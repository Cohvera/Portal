import {knowledgeKeyFor,KNOWLEDGE_LIBRARY} from './loxone-knowledge.js';
import {newFunction} from './phase5-model.js';

const MAX_BYTES=25*1024*1024;
const typeRules=[
 [/^(LightController\d*|LightGroup|Dimmer|CentralLight)$/i,'facilities','Verlichting','Bediening van de verlichting'],
 [/^(AutoJalousie\d*|Jalousie\d*|CentralJalousie|BlindController)$/i,'facilities','Zonwering en rolluiken','Bediening van de zonwering of rolluiken'],
 [/^(IRoomcontrol.*|RoomController.*|RoomControl.*|Heatmixer\d*|HeatingController.*|IntelligentRoomController.*)$/i,'facilities','Verwarming','Regeling van het binnenklimaat'],
 [/^(Ventilation.*|FanController.*|ACControl.*|AirCondition.*)$/i,'facilities','Ventilatie','Regeling van ventilatie of klimaat'],
 [/^(MediaClient|MusicServerZone|AudioZone|MusicZone|AudioPlayer|CentralAudio)$/i,'facilities','Multimedia','Bediening van audio'],
 [/^(Door|DoorController|Intercom.*)$/i,'facilities','Intercom','Bediening van de deurcommunicatie'],
 [/^(NfcCodeTouch|AccessController.*|AccessControl.*)$/i,'facilities','Toegang','Toegangsbediening'],
 [/^(Wallbox.*|EVCharger.*|ChargingStation.*|WallboxController.*)$/i,'facilities','Laadpaal','Bediening van het laden van de wagen'],
 [/^(EnergyManager.*|EnergyManagement.*|EnergyFlow.*|EnergyMonitor.*|PowerManager.*|Solar.*)$/i,'facilities','Zonne-installatie','Opvolging of regeling van energie'],
 [/^(Alarm|BurglarAlarm.*)$/i,'comfort','Inbraakalarm','Alarmering bij inbraak'],
 [/^(SmokeAlarm|FireAlarm.*|WaterAlarm.*|TechnicalAlarm.*)$/i,'comfort','Technisch alarm','Opvolging van technische alarmen'],
 [/^(Central|CentralControl.*|CentralRoom.*)$/i,'comfort','Centrale bediening','Centrale bediening van functies'],
 [/^(Presence.*|PresenceDetector.*)$/i,'sensors','Aanwezigheidsdetectie','Detectie van aanwezigheid'],
 [/^(AlarmClock.*|WakeUp.*)$/i,'comfort','Goedemorgen','Wekfunctie'],
 [/^(Sauna.*|Pool.*|Irrigation.*|Intelligent.*|RoomVentilation.*)$/i,'facilities','Overige regeling','Een aanvullende regeling'],
];
const sensorTypes=/^(TreeSensor|TreeAsensor|LoxAIRsensor|LoxAIRAsensor|DigitalIn|AnalogIn|VoltageIn|EIBsensor|VirtualIn|WeatherData|ModbusSensor|ModbusAnalogSensor)$/i;
const excluded=/^(InputRef.*|OutputRef.*|Text|Page|Program|Document|.*Caption.*|.*Ref|Comment|Note)$/i;
const technical=/^(And|Or|Xor|Not|Nand|Nor|Memory|Constant|PulseAt|LongClick|PushButton|PButtonT|Switch2Button|StairwayLS|Switch|RSFlipFlop|SRFlipFlop|Comparator|Formula|Counter|Timer|Delay|Monoflop|Multi.*Switch|Analog.*|Virtual.*|Logger|Mailer|Notification)$/i;
const attr=(e,k)=>e?.getAttribute(k)||'';
const direct=(e,tag)=>[...e.children].find(x=>x.localName===tag);
const clip=(s,n=3000)=>String(s||'').trim().slice(0,n);
function parentType(e,type){for(let p=e.parentElement;p;p=p.parentElement)if(attr(p,'Type')===type)return p;return null;}
function sensorRule(title,type){if(type==='WeatherData')return ['sensors','Weersensoren','Weergegevens'];for(const [re,name,description] of [[/temperatu|temperature/i,'Temperatuurmeting','Meting van de temperatuur'],[/beweging|aanwezig|presence|motion/i,'Aanwezigheidsdetectie','Detectie van aanwezigheid'],[/rook|smoke/i,'Rookmelders','Detectie van rook'],[/glasbreuk|glass.?break/i,'Glasbreukmelders','Detectie van glasbreuk'],[/raam|window/i,'Raamsensoren','Opvolging van een raamcontact'],[/water|lekkage|flood/i,'Watersensoren','Detectie van water of lekkage'],[/wind|regen|rain|zonneschijn/i,'Weersensoren','Meting van weersomstandigheden']])if(re.test(title))return ['sensors',name,description];return null;}
function comfortRule(title){const names={'huis verlaten':'Huis verlaten','alles uit':'Huis verlaten','allesuit':'Huis verlaten','goedenacht':'Goedenacht','goede nacht':'Goedenacht','goedemorgen':'Goedemorgen','huis diepe slaap':'Huis diepe slaap','paniek':'Paniek- en noodalarm','paniekalarm':'Paniek- en noodalarm','vorstbeveiliging':'Vorstbeveiliging','stormbeveiliging':'Stormbeveiliging','ruimte uit':'Ruimte uit','poetsmode':'Poetsmodus','poetsmodus':'Poetsmodus','huis betreden':'Huis betreden'};const n=names[title.trim().toLowerCase()];return n?['comfort',n,'Een centrale functie met de naam “'+title+'”']:null;}
function fnv(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
function signature(e){let out='';function walk(x){out+='<'+x.localName+Array.from(x.attributes).filter(a=>!['Px','Py','Px2','Py2','WF'].includes(a.name)).map(a=>a.name+'='+a.value).sort().join('|')+'>';for(const c of x.children)walk(c);}walk(e);return fnv(out);}
function decode(bytes){if(bytes[0]===0xff&&bytes[1]===0xfe)return new TextDecoder('utf-16le',{fatal:true}).decode(bytes);if(bytes[0]===0xfe&&bytes[1]===0xff)return new TextDecoder('utf-16be',{fatal:true}).decode(bytes);if(bytes[0]===0x3c&&bytes[1]===0)return new TextDecoder('utf-16le',{fatal:true}).decode(bytes);return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
export async function inspectLoxone(file){
 if(!/\.loxone$/i.test(file.name))throw new Error('Kies een .Loxone-projectbestand.');if(!file.size||file.size>MAX_BYTES)throw new Error('Het bestand is leeg of groter dan 25 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());let xml;try{xml=decode(bytes);}catch{throw new Error('Dit bestand heeft geen ondersteunde XML-tekstcodering. Open en bewaar het opnieuw in Loxone Config.');}
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('XML met externe definities wordt niet ingelezen.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='ControlList')throw new Error('Geen leesbaar Loxone Config-project (ControlList XML).');
 const nodes=[...doc.getElementsByTagName('C')];if(nodes.length>80000)throw new Error('Dit project bevat te veel onderdelen om in één keer te verwerken.');
 const document=nodes.find(e=>attr(e,'Type')==='Document');if(!document)throw new Error('De projectgegevens ontbreken in dit Loxone-bestand.');
 const documentId=attr(document,'U');if(!documentId)throw new Error('Dit project heeft geen herkenbare projectcode.');
 const places=new Map(nodes.filter(e=>attr(e,'Type')==='Place').map(e=>[attr(e,'U'),clip(attr(e,'Title'))]));
 const categories=new Map(nodes.filter(e=>attr(e,'Type')==='Category').map(e=>[attr(e,'U'),clip(attr(e,'Title'))]));
 const referenced=new Set(nodes.filter(e=>/^InputRef/.test(attr(e,'Type'))).map(e=>attr(e,'Ref')));
 const candidates=[],unknown=new Map(),seen=new Set();let ignored=0;
 for(const e of nodes){const type=attr(e,'Type'),page=parentType(e,'Page'),io=direct(e,'IoData'),isSensor=sensorTypes.test(type);if(excluded.test(type)){ignored++;continue;}
  if(!page&&!(isSensor&&(referenced.has(attr(e,'U'))||attr(io,'Visu')==='true')))continue;
  if(technical.test(type)&&!isSensor&&!comfortRule(attr(e,'Title'))){ignored++;continue;}
  const id=attr(e,'U');if(!id)continue;if(seen.has(id))throw new Error('Het bestand bevat dubbele blokcodes; de import is gestopt.');seen.add(id);
  const rawTitle=clip(attr(e,'Title')),match=typeRules.find(r=>r[0].test(type)),baseRule=isSensor?sensorRule(rawTitle,type):(comfortRule(rawTitle)||match?.slice(1)),libraryTopic=KNOWLEDGE_LIBRARY.topics.find(t=>t.id===knowledgeKeyFor(rawTitle,type)),rule=baseRule||(libraryTopic?[libraryTopic.group,libraryTopic.aliases[0],libraryTopic.title]:null);
  const inheritedIo=io||direct(page||e,'IoData'),roomRef=attr(inheritedIo,'Pr')||attr(direct(page||e,'IoData'),'Pr'),category=categories.get(attr(inheritedIo,'Cr'))||'';
  const room=places.get(roomRef)||'',location=/^(niet toegewezen|unassigned)$/i.test(room)?'':room;
  const scenes=[...new Set([...e.getElementsByTagName('LightsceneC')].map(x=>clip(attr(x,'Name'),160)).filter(Boolean))].slice(0,100);
  const [group,family,meaning]=rule||['facilities','Overige functie','Een functie'];const title=rawTitle||family;
  const description=baseRule?`${meaning}${location?' in '+location:''}.${scenes.length?' Ingestelde lichtsferen: '+scenes.join(', ')+'.':''}`:libraryTopic?`In de configuratie is “${title}” opgenomen${location?' voor '+location:''}.`:'';
  candidates.push({id,group,family,name:title,location,description,type,page:clip(attr(page,'Title')),category,scenes,signature:signature(e),recognized:!!rule,selected:!!rule,sensor:isSensor});
  if(!rule)unknown.set(type,(unknown.get(type)||0)+1);
 }
 if(candidates.length>1500)throw new Error('Meer dan 1500 mogelijke functies gevonden. Splits dit project op voor de import.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const date=attr(document,'Date').slice(0,10),version=attr(document,'ConfigVersion');
 return {file:clip(file.name),documentId,hash,projectName:clip(attr(document,'Title')),client:clip(attr(document,'Cust')),address:[attr(document,'Street'),attr(document,'PostCode'),attr(document,'Town')].filter(Boolean).join(' ').slice(0,3000),configDate:/^\d{4}-\d{2}-\d{2}$/.test(date)?date:'',softwareVersion:version,formatVersion:attr(doc.documentElement,'Version'),miniserver:nodes.filter(e=>['LoxLIVE','Miniserver','MiniserverGo'].includes(attr(e,'Type'))).map(e=>clip(attr(e,'Title'))).filter(Boolean).join(', ').slice(0,3000),rooms:[...places.values()],pages:nodes.filter(e=>attr(e,'Type')==='Page').map(e=>clip(attr(e,'Title'))),candidates,unknown:[...unknown].map(([type,count])=>({type,count})),ignored};
}
export function mergeLoxone(state,proposal,selectedIds){
 const selected=new Set(selectedIds),out=structuredClone(state),p=out.phase5;
 const incoming=proposal.candidates.filter(c=>selected.has(c.id));if(!incoming.length)throw new Error('Selecteer minstens één functie.');
 const existing=p.items.filter(i=>i.source?.documentId===proposal.documentId),oldById=new Map(existing.map(i=>[i.source.blockId,i]));
 const allFound=new Set(proposal.candidates.map(c=>c.id)),sameFile=p.importInfo?.hash===proposal.hash;
 let added=0,updated=0,missing=0;
 for(const c of incoming){let i=oldById.get(c.id);const baseline={name:c.name,location:c.location,description:c.description};if(i){const changed=i.source.signature!==c.signature||i.source.missing;i.source.reviewed=changed?false:i.source.reviewed;for(const k of Object.keys(baseline))if(i[k]===i.source.baseline[k])i[k]=baseline[k];updated++;}else{i=newFunction(c.group,c.name);Object.assign(i,{location:c.location,description:c.description,configuration:'configured',knowledgeKey:knowledgeKeyFor(c.name,c.type,c.family)});p.items.push(i);added++;}
  if(!i.knowledgeKey)i.knowledgeKey=knowledgeKeyFor(c.name,c.type,c.family);if(i.knowledgeKey&&!p.knowledge.topics.some(t=>t.id===i.knowledgeKey))i.knowledgeKey='';const reviewed=i.source?.reviewed||false;i.source={documentId:proposal.documentId,blockId:c.id,file:proposal.file,type:c.type,page:c.page,category:c.category,scenes:c.scenes,signature:c.signature,baseline,reviewed,missing:false};
  if(!sameFile){i.source.reviewed=false;i.test='pending';i.tester='';i.testDate='';}
 }
 for(const i of existing){if(!allFound.has(i.source.blockId)){i.source.missing=true;i.source.reviewed=false;i.test='pending';i.tester='';i.testDate='';missing++;}else if(!sameFile){i.source.reviewed=false;i.test='pending';i.tester='';i.testDate='';}}
 // Remove only untouched starter rows for families that now have actual imported instances.
 const families=new Set(incoming.map(c=>c.family));p.items=p.items.filter(i=>i.images?.length||i.integration||i.source||!families.has(i.name)||i.configuration!=='undecided'||['description','location','customerNote','internalNote','tester','testDate'].some(k=>i[k]));
 if(p.items.filter(i=>!i.integration).length>1500)throw new Error('De import zou meer dan 1500 functionaliteiten opleveren. Er is niets overgenomen.');
 if(!sameFile)p.items.forEach(i=>{i.test='pending';i.tester='';i.testDate='';});
 p.configFile=proposal.file;p.configDate=proposal.configDate;p.miniserver=proposal.miniserver;
 // Software version is not a project revision: retain a manually entered project version.
 if(!p.configVersion||p.configVersion==='Bestandsversie '+p.importInfo?.hash?.slice(0,12))p.configVersion='Bestandsversie '+proposal.hash.slice(0,12);
 if(!out.project.name)out.project.name=proposal.projectName;if(!out.project.client)out.project.client=proposal.client;if(!out.project.address)out.project.address=proposal.address;
 p.importInfo={file:proposal.file,documentId:proposal.documentId,hash:proposal.hash,softwareVersion:proposal.softwareVersion,formatVersion:proposal.formatVersion,importedAt:new Date().toISOString(),rooms:proposal.rooms,pages:proposal.pages,unknown:proposal.unknown,found:proposal.candidates.length,selected:incoming.length};
 return {state:out,summary:{added,updated,missing}};
}
