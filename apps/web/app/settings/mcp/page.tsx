"use client";
import { useEffect, useState } from "react";
import { useCompany } from "../../PortalShell";
import { request } from "../../../lib/projects";
import "./mcp.css";

type Token = { id: string; name: string; companyCodes: string[]; allowWrite: boolean; expiresAt: string; revokedAt: string | null };
export default function McpSettings() {
  const { companies } = useCompany();
  const [tokens, setTokens] = useState<Token[]>([]), [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState(""), [days, setDays] = useState(30), [allowWrite, setAllowWrite] = useState(false);
  const [secret, setSecret] = useState(""), [endpoint, setEndpoint] = useState(""), [error, setError] = useState("");
  const [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false), [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    setEndpoint(`${window.location.origin}/api/mcp`);
    request<Token[]>("/api/auth/mcp-tokens").then(rows => { if (active) { setTokens(rows); setLoaded(true); } })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  async function create(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setSecret(""); setCopied(false);
    try {
      const { token, ...row } = await request<Token & { token: string }>("/api/auth/mcp-tokens", {
        method: "POST", body: JSON.stringify({ name, days, companyCodes: selected, allowWrite }),
      });
      setSecret(token); setTokens(rows => [row, ...rows]); setName("");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true); setError("");
    try {
      await request(`/api/auth/mcp-tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
      setTokens(rows => rows.map(t => t.id === id ? { ...t, revokedAt: new Date().toISOString() } : t));
      setSecret("");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="main mcp-settings">
    <h1>AI-koppelingen (MCP)</h1>
    <p>Laat je AI-assistent werken met projecten, taken, offertes, dashboards, keuringen en andere portalgegevens.</p>
    <section className="mcp-card"><h2>Verbinden</h2>
      <p>Voeg in een MCP-client een server met Streamable HTTP toe en vul dit adres in:</p>
      <code className="mcp-code">{endpoint || "Adres laden…"}</code>
      <p>Gebruik een persoonlijke sleutel als Bearer-token in de Authorization-header. Kies een client die eigen headers ondersteunt.</p>
      <p>Je huidige bedrijfsrechten blijven gelden. Een sleutel geeft geen toegang tot portaalbeheer. De offertes en offerte-KPI’s gebruiken Plenion-data; overige salesdashboardtabs bevatten demodata.</p>
    </section>
    {error && <p role="alert" className="alert">{error}</p>}
    <section className="mcp-card"><h2>Nieuwe toegangssleutel</h2>
      <form onSubmit={create} className="mcp-form">
        <label>Naam voor deze koppeling<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Bijvoorbeeld: mijn AI-assistent" /></label>
        <fieldset><legend>Toegestane bedrijven</legend>{companies.map(c => <label key={c.code} className="mcp-check"><input type="checkbox" checked={selected.includes(c.code)}
          onChange={e => setSelected(rows => e.target.checked ? [...rows, c.code] : rows.filter(code => code !== c.code))} />{c.name}</label>)}</fieldset>
        <label>Geldigheid<select value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>7 dagen</option><option value={30}>30 dagen</option><option value={90}>90 dagen</option></select></label>
        <label className="mcp-check"><input type="checkbox" checked={allowWrite} onChange={e => setAllowWrite(e.target.checked)} />Ook wijzigingen toestaan binnen mijn bedrijfsrechten</label>
        <p>Standaard kan de assistent alleen lezen. Bij schrijftoegang toont de assistent eerst een voorbeeld en vraagt hij om goedkeuring.</p>
        <button className="primary-button" disabled={busy || !selected.length || !name.trim()}>{busy ? "Even wachten…" : "Sleutel aanmaken"}</button>
      </form>
      {secret && <div role="status" className="mcp-secret"><strong>Bewaar deze sleutel nu. Hij wordt één keer getoond.</strong>
        <code className="mcp-code">{secret}</code><button className="secondary-button" onClick={async () => {
          try { await navigator.clipboard.writeText(secret); setCopied(true); } catch { setError("Kopiëren is niet gelukt. Selecteer de sleutel en kopieer hem handmatig."); }
        }}>{copied ? "Gekopieerd" : "Sleutel kopiëren"}</button> <button className="secondary-button" onClick={() => setSecret("")}>Sleutel verbergen</button>
        <p>Deel deze sleutel alleen met de bedoelde assistent. Trek hem hieronder in wanneer je de koppeling niet meer gebruikt.</p></div>}
    </section>
    <section className="mcp-card"><h2>Mijn toegangssleutels</h2>
      {!loaded ? <p>Sleutels laden…</p> : !tokens.length ? <p>Je hebt nog geen toegangssleutels.</p> : <ul className="mcp-tokens">{tokens.map(t => {
        const inactive = !!t.revokedAt || Date.parse(t.expiresAt) <= Date.now();
        return <li key={t.id}><div><strong>{t.name}</strong><p>{t.companyCodes.join(", ")} · {t.allowWrite ? "Lezen en wijzigen" : "Alleen lezen"}</p>
          <small>{t.revokedAt ? "Ingetrokken" : `Geldig tot ${new Date(t.expiresAt).toLocaleDateString("nl-BE")}`}</small></div>
          <button className="secondary-button" disabled={busy || inactive} onClick={() => revoke(t.id)}>{inactive ? "Inactief" : "Intrekken"}</button></li>;
      })}</ul>}
    </section>
  </main>;
}
