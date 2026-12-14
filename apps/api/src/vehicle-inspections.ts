import { BadRequestException, Body, ConflictException, Controller, Get, Param, Put } from "@nestjs/common";
import { prisma } from "@cohvera/database";

type Vehicle = { plate: string; name: string; next_inspection: string };
type LegacyFleet = {
  snapshot_id: string;
  source_observed_at: string;
  vehicles: Vehicle[];
};

function invalid(message: string): never {
  throw new BadRequestException(message);
}

export function vehicleSettings(body: unknown) {
  const { revision, vehicles } = (body ?? {}) as { revision?: number; vehicles?: unknown };
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0 || revision >= 2147483647)
    return invalid("Ongeldige versie van de voertuigenlijst.");
  if (!Array.isArray(vehicles) || vehicles.length > 200)
    return invalid("Voeg maximaal 200 voertuigen toe.");

  const plates = new Set<string>();
  const cleaned = vehicles.map((entry: unknown): Vehicle => {
    const row = (entry ?? {}) as Partial<Vehicle>;
    const plate = typeof row.plate === "string" ? row.plate.trim().toUpperCase() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const next = row.next_inspection;
    if (!/^[A-Z0-9][A-Z0-9 -]{0,29}$/.test(plate))
      return invalid("Vul per voertuig een geldige nummerplaat in.");
    if (typeof row.name !== "string" || name.length > 150 || /[\u0000-\u001f]/.test(name))
      return invalid("Gebruik een voertuigomschrijving van maximaal 150 tekens.");
    if (typeof next !== "string" || (next !== "" &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(next) || !Number.isFinite(Date.parse(next)) ||
         new Date(next).toISOString().slice(0, 10) !== next)))
      return invalid("Vul een geldige volgende keuringsdatum in of laat die leeg.");
    const plateKey = plate.replace(/[ -]/g, "");
    if (plates.has(plateKey)) return invalid(`Nummerplaat ${plate} staat meer dan één keer in de lijst.`);
    plates.add(plateKey);
    return { plate, name, next_inspection: next };
  });
  return { revision, vehicles: cleaned };
}

@Controller("companies/:companyCode/middleware/vehicle-inspections")
export class VehicleInspectionsController {
  @Get()
  async get(@Param("companyCode") companyCode: string) {
    const board = await prisma.tvBoard.findUnique({
      where: { companyCode },
      select: { managedVehicles: true, vehicleRevision: true, fleet: true },
    });
    const revision = board?.vehicleRevision ?? 0;
    if (board?.managedVehicles != null)
      return { revision, mode: "portal", vehicles: board.managedVehicles };
    const fleet = board?.fleet as LegacyFleet | null | undefined;
    if (!fleet) return { revision, mode: "empty", vehicles: [] };

    const source = await prisma.qboxImport.findUnique({
      where: { companyCode },
      select: { snapshotId: true },
    });
    const age = Date.now() - Date.parse(fleet.source_observed_at);
    const fresh = age >= -60000 && age < 86400000 && fleet.snapshot_id === source?.snapshotId;
    return {
      revision,
      mode: fresh ? "qbox" : "qbox-stale",
      vehicles: fleet.vehicles.map(({ plate, name, next_inspection }) => ({ plate, name, next_inspection })),
    };
  }

  @Put()
  async save(@Param("companyCode") companyCode: string, @Body() body: unknown) {
    const { revision, vehicles } = vehicleSettings(body);
    await prisma.$transaction(async (tx) => {
      await tx.tvBoard.createMany({ data: [{ companyCode }], skipDuplicates: true });
      const result = await tx.tvBoard.updateMany({
        where: { companyCode, vehicleRevision: revision },
        data: { managedVehicles: vehicles, vehicleRevision: { increment: 1 } },
      });
      if (!result.count) throw new ConflictException("De voertuigenlijst is intussen gewijzigd. Vernieuw de lijst voor je opnieuw opslaat.");
    });
    return { revision: revision + 1, mode: "portal", vehicles };
  }
}
