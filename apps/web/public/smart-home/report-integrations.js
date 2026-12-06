import {reportImagesForItems} from './report-images.js';
import {syncIntegrations} from './integration-sync.js';
import {configStates,testStates} from './phase5-model.js';
import {techniques} from './catalog.js';
import {reportIcon} from './report-icons.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const integrationIntro='De koppelingen zijn overgenomen uit fase 2. Hieronder staat de configuratie- en teststatus uit fase 5.';
export function reportIntegrations(state){syncIntegrations(state);return state.phase5.items.filter(i=>i.integration).map(i=>{const v=state.techniques[i.integration.techniqueId];const pending=i.integration.reviewRequired||i.integration.missing&&i.configuration!=='absent';return {
 item:{name:i.name,location:i.location,images:(i.images||[]).filter(a=>a.includeInReport===true)},id:i.integration.techniqueId,configuration:i.configuration,needsReview:pending,title:i.name,device:[v.brand,v.model].filter(Boolean).join(' ')||'Merk/type nog te bepalen',
 description:i.description||'Werking nog te beschrijven.',
 status:(pending?'Te controleren · ':'')+configStates[i.configuration]+(i.configuration!=='absent'?' · '+testStates[i.test]:''),
 passed:!pending&&i.configuration==='configured'&&i.test==='passed',
 openPoints:[...new Set([i.customerNote,v.openPoints,i.integration.missing?'Niet meer als koppeling gekozen in fase 2.':''].filter(Boolean))].join(' · '),location:i.location,
 tester:i.tester,testDate:i.testDate
 };});}
export function integrationReportView(state){const rows=reportIntegrations(state);return `<section class="integration-report-card"><div class="compact-card-heading"><span class="compact-symbol">${reportIcon('integrations')}</span><h2>Integraties</h2><span class="compact-badge">Fase 2 + 5</span></div><p class="compact-explanation">${integrationIntro}</p>${rows.length?`<ul class="integration-report-list">${rows.map(r=>`<li><div><strong>${esc(r.title)}</strong><span class="integration-status ${r.passed?'integration-passed':''}">${esc(r.status)}</span></div><p>${esc(r.device)}${r.location?' · '+esc(r.location):''}</p><p>${esc(r.description)}</p>${r.openPoints?`<p class="compact-warning">Afspraak: ${esc(r.openPoints)}</p>`:''}${reportImagesForItems([r.item])}</li>`).join('')}</ul>`:'<p>Er zijn nog geen koppelingen geselecteerd in fase 2.</p>'}<p class="compact-reference">Bron: fase 2 · Integratiedocument; opvolging: fase 5</p><button class="text-button" data-view="programming">Configuratie en tests opvolgen</button> <button class="text-button" data-view="review">Integraties in fase 2 bekijken</button></section>`;}

export function reportTotals(state,cards){const counts={present:0,partial:0,absent:0,planned:0,unknown:0};cards.forEach(c=>counts[c.status]++);reportIntegrations(state).forEach(i=>counts[i.needsReview?'unknown':({configured:'present',partial:'partial',absent:'absent',planned:'planned',undecided:'unknown'})[i.configuration]]++);return counts;}
