import {KNOWLEDGE_LIBRARY} from './loxone-knowledge-data.js';
export {KNOWLEDGE_LIBRARY};
export const newKnowledge=()=>structuredClone(KNOWLEDGE_LIBRARY);
const norm=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const types=[
 [/^(LightController\d*|LightGroup|Dimmer|CentralLight)$/i,'lighting'],
 [/^(AutoJalousie\d*|Jalousie\d*|CentralJalousie|BlindController)$/i,'shading'],
 [/^(IRoomcontrol.*|RoomController.*|RoomControl.*|Heatmixer\d*|HeatingController.*|IntelligentRoomController.*)$/i,'heating'],
 [/^(ACControl.*|AirCondition.*)$/i,'cooling'],[/^(Ventilation.*|FanController.*|RoomVentilation.*)$/i,'ventilation'],
 [/^(MediaClient|MusicServerZone|AudioZone|MusicZone|AudioPlayer|CentralAudio)$/i,'audio'],
 [/^(Door|DoorController|Intercom.*)$/i,'intercom'],[/^(NfcCodeTouch|AccessController.*|AccessControl.*)$/i,'access'],
 [/^(Wallbox.*|EVCharger.*|ChargingStation.*)$/i,'charging'],
 [/^(EnergyFlow.*|EnergyMonitor.*)$/i,'energy_monitor'],[/^(LoadManager.*|LoadManagement.*)$/i,'load'],[/^SpotPrice.*$/i,'prices'],
 [/^(EnergyManager.*|EnergyManagement.*|PowerManager.*|Solar.*)$/i,'energy'],
 [/^(Alarm|BurglarAlarm.*)$/i,'intrusion'],[/^(SmokeAlarm|FireAlarm.*|WaterAlarm.*|TechnicalAlarm.*)$/i,'technical_alarm'],
 [/^(Central|CentralControl.*|CentralRoom.*)$/i,'central'],[/^(Presence.*|PresenceDetector.*)$/i,'presence'],
 [/^(AlarmClock.*|WakeUp.*)$/i,'wake'],[/^Irrigation.*$/i,'irrigation']
];
export function knowledgeKeyFor(name,type='',family=''){
 const nameTopic=KNOWLEDGE_LIBRARY.topics.find(t=>t.aliases.some(a=>norm(a)===norm(name)));
 // A named central command carries more meaning than the generic Central/PushButton block type.
 if(nameTopic&&nameTopic.group==='comfort'&&!/^(Alarm|SmokeAlarm)$/i.test(type))return nameTopic.id;
 if(/^(TreeSensor|TreeAsensor|LoxAIRsensor|LoxAIRAsensor|DigitalIn|AnalogIn|VoltageIn|EIBsensor|VirtualIn|WeatherData)$/i.test(type)){if(type==='WeatherData')return 'weather';for(const [re,key] of [[/temperatu|temperature/i,'temperature'],[/beweging|aanwezig|presence|motion/i,'presence'],[/rook|smoke/i,'smoke'],[/glasbreuk|glass.?break/i,'glass'],[/raam|window/i,'windows'],[/water|lekkage|flood/i,'water'],[/vocht|humidity|co2/i,'humidity'],[/wind|regen|rain|zonneschijn/i,'weather']])if(re.test(name))return key;}
 const match=types.find(([re])=>re.test(type));if(match)return match[1];
 if(nameTopic)return nameTopic.id;
 return KNOWLEDGE_LIBRARY.topics.find(t=>t.aliases.some(a=>norm(a)===norm(family)))?.id||'';
}
export const topicFor=(p,item)=>p.knowledge.topics.find(t=>t.id===item.knowledgeKey);
export const confirmedTexts=(p,item)=>{const t=topicFor(p,item);return (t?.options||[]).filter(o=>item.confirmedFeatures.includes(o.id)).map(o=>o.text);};
export function sourceLabels(knowledge,topic){return topic.sources.map(ref=>{const s=knowledge.sources.find(s=>s.id===ref.id);return `${s?.title||ref.id} · PDF p. ${ref.pages.join(', ')}`;});}
export function reportSections(p){const result=new Map();for(const i of p.items.filter(i=>['configured','partial'].includes(i.configuration))){const topic=topicFor(p,i),key=i.group+':'+(topic?.id||'custom');if(!result.has(key))result.set(key,{group:i.group,topic,items:[]});result.get(key).items.push(i);}return [...result.values()];}
export function parseKnowledge(raw){if(raw==null)return newKnowledge();
 const str=(s,max=20000)=>{if(typeof s!=='string'||s.length>max)throw new Error('Ongeldige achtergrondbibliotheek.');return s;};
 const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw new Error('Ongeldige achtergrondlijst.');return v;};
 const id=s=>{str(s,100);if(!/^[a-z0-9_-]+$/.test(s))throw new Error('Ongeldige achtergrondsleutel.');return s;};
 const unique=v=>{if(new Set(v.map(x=>x.id)).size!==v.length)throw new Error('Dubbele achtergrondsleutel.');return v;};
 const sources=unique(list(raw.sources,30).map(s=>{if(!Number.isInteger(s.pages)||s.pages<1)throw new Error('Ongeldige bronpagina’s.');return {id:id(s.id),title:str(s.title,1000),pages:s.pages,sha256:str(s.sha256,100)};}));
 const topics=unique(list(raw.topics,100).map(t=>{if(!['facilities','sensors','comfort'].includes(t.group))throw new Error('Ongeldige achtergrondrubriek.');return {id:id(t.id),title:str(t.title,1000),group:t.group,aliases:list(t.aliases,50).map(a=>str(a,1000)),summary:str(t.summary),options:unique(list(t.options,50).map(o=>({id:id(o.id),label:str(o.label,1000),text:str(o.text)}))),prompts:list(t.prompts,30).map(a=>str(a,3000)),sources:list(t.sources,30).map(r=>{const s=sources.find(s=>s.id===r.id);if(!s)throw new Error('Onbekende achtergrondbron.');return {id:r.id,pages:list(r.pages,100).map(n=>{if(!Number.isInteger(n)||n<1||n>s.pages)throw new Error('Ongeldige bronverwijzing.');return n;})};})};}));
 return {version:str(raw.version,100),title:str(raw.title,1000),sources,topics};
}
