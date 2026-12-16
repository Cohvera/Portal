"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCompany } from "../../../PortalShell";
import { request } from "../../../../lib/projects";
import { inspection, sortInspectionVehicles, tvToday, type InspectionVehicle } from "../../../../lib/tv";
import "./vehicles.css";

type Fleet = {
  revision: number;
  mode: "portal" | "empty" | "qbox" | "qbox-stale";
  vehicles: InspectionVehicle[];
};
type Row = InspectionVehicle & { key: string };
const newVehicle: InspectionVehicle = { plate: "", name: "", next_inspection: "" };
const toRows = (vehicles: InspectionVehicle[]) => vehicles.map((vehicle, index) => ({ ...vehicle, key: String(index) }));

export default function VehicleInspectionsPage() {
  const { companyCode, companies, can } = useCompany();
  if (!can("projects.read"))
    return <main className="main"><h1>Autokeuringen</h1><p>Je hebt geen toegang tot de voertuigen van dit bedrijf.</p></main>;
  return <VehicleInspections key={companyCode} companyCode={companyCode}
    companyName={companies.find(company => company.code === companyCode)?.name ?? companyCode}
    canManage={can("projects.manage")}/>;
}

function VehicleInspections({companyCode, companyName, canManage}: {
  companyCode: string; companyName: string; canManage: boolean;
}) {
  const url = `/api/companies/${encodeURIComponent(companyCode)}/middleware/vehicle-inspections`;
  const [fleet, setFleet] = useState<Fleet | null>(null);
  const [draft, setDraft] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const nextDraftKey = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    request<Fleet>(url, { signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setFleet(data);
      setDraft(toRows(data.vehicles));
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Voertuigen ophalen mislukt.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [url, reload]);

  const vehicles = draft.map(({key, ...vehicle}) => vehicle);
  const changed = !!fleet && JSON.stringify(vehicles) !== JSON.stringify(fleet.vehicles);
  const fromQbox = fleet?.mode === "qbox" || fleet?.mode === "qbox-stale";
  const term = query.trim().toLocaleLowerCase("nl-BE");
  const visible = sortInspectionVehicles(draft).filter(vehicle =>
    `${vehicle.plate} ${vehicle.name}`.toLocaleLowerCase("nl-BE").includes(term),
  );
  const day = tvToday(Date.now());

  function refresh() {
    setLoading(true);
    setError("");
    setMessage("");
    setReload(value => value + 1);
  }

  function edit(row?: Row) {
    setEditing(row ?? { ...newVehicle, key: `new-${nextDraftKey.current++}` });
    editor.current?.showModal();
  }

  function updateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const updated = { ...editing, plate: editing.plate.trim().toUpperCase(), name: editing.name.trim() };
    if (!updated.plate) return;
    setDraft(rows => rows.some(row => row.key === updated.key)
      ? rows.map(row => row.key === updated.key ? updated : row)
      : [...rows, updated]);
    setQuery("");
    setMessage("");
    editor.current?.close();
  }

  async function save() {
    if (!fleet || !canManage || busy || loading) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const updated = await request<Fleet>(url, {
        method: "PUT",
        body: JSON.stringify({ revision: fleet.revision, vehicles }),
      });
      setFleet(updated);
      setDraft(toRows(updated.vehicles));
      setMessage("Opgeslagen. Het tv-scherm neemt de lijst over bij de volgende verversing.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voertuigen opslaan mislukt.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="main vehicle-inspections">
    <nav className="vehicle-nav" aria-label="Gerelateerde pagina’s">
      <Link href="/tools">← Tools & Middleware</Link>
      <Link href="/projects/tv">Naar het tv-scherm →</Link>
    </nav>
    <header className="section-heading vehicle-heading">
      <div>
        <p className="eyebrow">Middleware · {companyName}</p>
        <h1>Autokeuringen</h1>
        <p className="muted">Beheer de volgende keuringsdatum per voertuig. De lijst verschijnt op het tv-scherm van {companyName}.</p>
      </div>
      {canManage && fleet && <button className="button-primary" type="button" disabled={busy || loading || draft.length >= 200} onClick={() => edit()}>Voertuig toevoegen</button>}
    </header>

    <section className="card vehicle-panel" aria-label="Voertuigenlijst" aria-busy={loading}>
      {fromQbox && <p className="vehicle-note">
        {fleet.mode === "qbox-stale"
          ? "Dit is de laatst ontvangen Qbox-lijst. Controleer de keuringsdatums voor je ze overneemt."
          : "Deze lijst komt van de Qbox."}
        {canManage && " Bij opslaan wordt de lijst voortaan in Portal beheerd."}
      </p>}
      {loading && <p role="status">Voertuigen ophalen…</p>}
      {fleet && <>
        {!!draft.length && <div className="vehicle-toolbar">
          <label>Zoek een voertuig<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nummerplaat of naam"/></label>
          <span role="status">{visible.length} van {draft.length} {draft.length === 1 ? "voertuig" : "voertuigen"}</span>
        </div>}
        {visible.length ? <ul className="vehicle-list">
          {visible.map(row => {
            const status = inspection(row.next_inspection, day);
            return <li key={row.key} className="vehicle-row">
              <div><strong>{row.plate || "Nummerplaat onbekend"}</strong>{row.name && <span>{row.name}</span>}</div>
              <div><span>Volgende keuring</span><strong>{row.next_inspection ? row.next_inspection.split("-").reverse().join("/") : "Onbekend"}</strong></div>
              <span className={`vehicle-status vehicle-status-${status.color}`}><i aria-hidden="true"/>{status.label}</span>
              {canManage && <button className="secondary-button" type="button" aria-label={`Bewerk ${row.plate || row.name || "voertuig"}`} disabled={busy || loading} onClick={() => edit(row)}>Bewerken</button>}
            </li>;
          })}
        </ul> : <div className="vehicle-empty">
          <strong>{draft.length ? "Geen voertuigen gevonden" : "Nog geen voertuigen toegevoegd"}</strong>
          <p>{draft.length ? "Zoek op een andere nummerplaat of naam."
            : canManage ? "Voeg een voertuig toe met de knop bovenaan." : "Een beheerder kan voertuigen toevoegen."}</p>
        </div>}
      </>}
      {canManage && fleet && (changed || fromQbox) && <footer className="vehicle-footer">
        <p>{changed ? "Je hebt onopgeslagen wijzigingen." : "Neem de lijst over om ze hier te beheren."}</p>
        <div>
          {changed && <button className="secondary-button" type="button" disabled={busy || loading} onClick={() => {setDraft(toRows(fleet.vehicles)); setError("");}}>Wijzigingen ongedaan maken</button>}
          <button className="button-primary" type="button" disabled={busy || loading} onClick={save}>
            {busy ? "Opslaan…" : fromQbox ? "Overnemen in Portal" : "Wijzigingen opslaan"}
          </button>
        </div>
      </footer>}
      {error && <div className="alert" role="alert">
        {error} <button type="button" className="secondary-button" disabled={loading || busy}
          onClick={() => {if (!changed || window.confirm("Je onopgeslagen wijzigingen gaan verloren. Lijst vernieuwen?")) refresh();}}>Lijst vernieuwen</button>
      </div>}
      {message && <p className="vehicle-note" role="status">{message}</p>}
    </section>

    <dialog ref={editor} className="vehicle-editor" aria-labelledby="vehicle-editor-title" onClose={() => setEditing(null)}>
      {editing && <form className="task-form" onSubmit={updateDraft}>
        <h2 id="vehicle-editor-title">{draft.some(row => row.key === editing.key) ? "Voertuig bewerken" : "Voertuig toevoegen"}</h2>
        <label>Nummerplaat<input autoFocus required value={editing.plate} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9 \u002D]{0,29}"
          onChange={event => setEditing({...editing, plate: event.target.value})}/></label>
        <label>Naam of model <span className="muted">(optioneel)</span><input value={editing.name} maxLength={150}
          onChange={event => setEditing({...editing, name: event.target.value})}/></label>
        <label>Volgende keuring <span className="muted">(optioneel)</span><input type="date" max="9999-12-31" value={editing.next_inspection}
          onChange={event => setEditing({...editing, next_inspection: event.target.value})}/></label>
        <footer className="vehicle-editor-actions">
          {draft.some(row => row.key === editing.key) && <button className="secondary-button vehicle-remove" type="button"
            onClick={() => {setDraft(rows => rows.filter(row => row.key !== editing.key)); setMessage(""); editor.current?.close();}}>Verwijderen uit lijst</button>}
          <button className="secondary-button" type="button" onClick={() => editor.current?.close()}>Annuleren</button>
          <button className="button-primary" type="submit">Bewaren in concept</button>
        </footer>
      </form>}
    </dialog>
  </main>;
}
