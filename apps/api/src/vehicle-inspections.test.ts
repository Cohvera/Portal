import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { prisma } from "@cohvera/database";
import { VehicleInspectionsController, vehicleSettings } from "./vehicle-inspections";

const vehicle = { plate: "1-TEST-123", name: "Testwagen", next_inspection: "2027-01-15" };

test("vehicle input rejects duplicate plates and impossible dates, and accepts an empty fleet", () => {
  assert.deepEqual(vehicleSettings({ revision: 0, vehicles: [] }), { revision: 0, vehicles: [] });
  assert.deepEqual(vehicleSettings({ revision: 1, vehicles: [{ ...vehicle, plate: " 1-test-123 ", owner: "ignored" }] }).vehicles, [vehicle]);
  assert.throws(() => vehicleSettings({ revision: 1, vehicles: [vehicle, { ...vehicle, plate: "1 TEST 123" }] }), /meer dan één keer/);
  assert.throws(() => vehicleSettings({ revision: 1, vehicles: [{ ...vehicle, next_inspection: "2027-02-29" }] }), /keuringsdatum/);
});

test("a new company starts empty and a saved empty fleet takes precedence over Qbox data", async (t) => {
  const legacy = { snapshot_id: "snapshot", source_observed_at: new Date().toISOString(), vehicles: [{ ...vehicle, source_id: "old" }] };
  const { tvBoard, qboxImport } = prisma;
  const findBoard = tvBoard.findUnique;
  const findImport = qboxImport.findUnique;
  t.after(() => { tvBoard.findUnique = findBoard; qboxImport.findUnique = findImport; });
  tvBoard.findUnique = (async ({ where }: { where: { companyCode: string } }) =>
    where.companyCode === "TOMME"
      ? { fleet: legacy, managedVehicles: null, vehicleRevision: 0 }
      : where.companyCode === "QHOME"
        ? { fleet: legacy, managedVehicles: [], vehicleRevision: 2 }
        : null
  ) as unknown as typeof findBoard;
  const source = t.mock.fn(async () => ({ snapshotId: "snapshot" }));
  qboxImport.findUnique = source as unknown as typeof findImport;
  const controller = new VehicleInspectionsController();
  assert.deepEqual(await controller.get("WARCO"), { mode: "empty", revision: 0, vehicles: [] });
  assert.deepEqual(await controller.get("QHOME"), { mode: "portal", revision: 2, vehicles: [] });
  assert.deepEqual(await controller.get("TOMME"), { mode: "qbox", revision: 0, vehicles: [vehicle] });
  assert.equal(source.mock.callCount(), 1);
});

test("vehicle updates use the company and revision from the authorized route and detect stale writes", async (t) => {
  const updates: unknown[] = [];
  const transaction = prisma.$transaction;
  t.after(() => { prisma.$transaction = transaction; });
  prisma.$transaction = (async (run: (tx: unknown) => Promise<void>) =>
    run({ tvBoard: {
      createMany: async (args: unknown) => {
        assert.deepEqual(args, { data: [{ companyCode: "WARCO" }], skipDuplicates: true });
      },
      updateMany: async (args: { where: { companyCode: string; vehicleRevision: number } }) => {
        updates.push(args);
        return { count: args.where.vehicleRevision === 0 ? 1 : 0 };
      },
    } })
  ) as typeof transaction;
  const controller = new VehicleInspectionsController();
  assert.deepEqual(await controller.save("WARCO", { revision: 0, companyCode: "TOMME", vehicles: [vehicle] }),
    { revision: 1, mode: "portal", vehicles: [vehicle] });
  assert.deepEqual(updates[0], {
    where: { companyCode: "WARCO", vehicleRevision: 0 },
    data: { managedVehicles: [vehicle], vehicleRevision: { increment: 1 } },
  });
  await assert.rejects(controller.save("WARCO", { revision: 3, vehicles: [] }), /intussen gewijzigd/);
});
