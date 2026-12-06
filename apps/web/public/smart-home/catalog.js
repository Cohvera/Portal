export const techniques = [
 {id:'warmtepomp',name:'Warmtepomp',group:'Klimaat',icon:'heat',functions:['Verwarming automatisch regelen','Koeling automatisch regelen','Gewenste temperatuur instellen','Temperaturen en werkingsstatus bekijken','Een storing of waarschuwing ontvangen']},
 {id:'airco',name:'Airconditioning',group:'Klimaat',icon:'snow',functions:['Aan en uit zetten','Gewenste temperatuur per ruimte instellen','Verwarmen of koelen kiezen','Aanpassen bij afwezigheid of open raam','Werkingsstatus of storingen bekijken']},
 {id:'ventilatie',name:'Ventilatie',group:'Klimaat',icon:'wind',functions:['Ventilatiestand kiezen','Aanpassen aan luchtkwaliteit of vocht','Tijdelijk extra ventileren','Aanpassen bij afwezigheid','Werkingsstatus of filtermelding bekijken']},
 {id:'boiler',name:'Boiler',group:'Klimaat',icon:'water',functions:['Opwarmen vrijgeven','Opwarmen op afgesproken tijdstippen','Opwarmen bij beschikbare zonne-energie','Warmwatertemperatuur bekijken','Werkingsstatus of storingen bekijken']},
 {id:'deursloten',name:'Deursloten',group:'Toegang',icon:'lock',functions:['Deur ontgrendelen vanuit de app','Ontgrendelen met code of toegangssleutel','Ontgrendelen vanuit de intercom','Toegang beperken tot personen of tijdstippen','Vergrendelstatus bekijken als het slot die doorgeeft']},
 {id:'contacten',name:'Magneetcontacten',group:'Toegang',icon:'door',functions:['Open deuren of ramen bekijken','Een melding ontvangen als iets open blijft','Verwarming of koeling aanpassen bij open raam','Contacten gebruiken bij de alarmfunctie','Een actie starten bij openen of sluiten']},
 {id:'laadpaal',name:'Laadpaal',group:'Energie',icon:'charge',functions:['Laden starten en stoppen','Laadvermogen aanpassen aan huisverbruik','Laden met beschikbare zonne-energie','Laden op afgesproken tijdstippen','Laadstatus en verbruik bekijken']},
 {id:'pv',name:'PV omvormer',group:'Energie',icon:'sun',functions:['Actuele zonneproductie bekijken','Opgewekte energie bekijken','Toestellen laten reageren op beschikbare zonne-energie','Werkingsstatus of storingen bekijken','Vermogensbegrenzing onderzoeken met de installateur']},
 {id:'regenwaterput',name:'Regenwaterput',group:'Water',icon:'water',functions:['Waterniveau bekijken','Beschikbare voorraad in liter bekijken','Een melding ontvangen bij laag waterpeil','Sensorstatus of meetfout bekijken','Niveauhistoriek bekijken']},
 {id:'batterij',name:'Thuisbatterij',group:'Energie',icon:'battery',functions:['Batterijpercentage bekijken','Laad- en ontlaadvermogen bekijken','Werkingsstatus of storingen bekijken','Laden met beschikbare zonne-energie afstemmen','Laad- en ontlaadgedrag laten sturen']}
];
// Stable integration records: a later authenticated SharePoint adapter returns
// this same schema. No invented products or compatibility claims are bundled.
export async function loadIntegrationCatalog(){
 const response=await fetch('./integration-catalog.json',{cache:'no-cache'});
 if(!response.ok) throw new Error('Toestelcatalogus niet beschikbaar');
 const data=await response.json();
 if(data.schemaVersion!==1 || !Array.isArray(data.integrations)) throw new Error('Ongeldige toestelcatalogus');
 return data.integrations.filter(x=>x && typeof x.id==='string' && techniques.some(t=>t.id===x.techniqueId) && typeof x.brand==='string' && typeof x.model==='string' && typeof x.method==='string' && x.verified===true);
}
