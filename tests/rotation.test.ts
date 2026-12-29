import assert from "node:assert/strict";
import {emptyPortal} from "../lib/initial-data";
import {defaultEvent,generateMonth,weekday,type Member} from "../lib/model";
import {suggestMonth,repertoireReview} from "../lib/rotation";
import {parseText} from "../lib/import-calendar";
const d=emptyPortal();
const mk=(id:string,skills:string[],extra:Partial<Member>={}):Member=>({id,name:id,skills,status:"Ativo",notes:"",...extra});
d.members=[
 ...Array.from({length:7},(_,i)=>mk("Ministro "+i,["Ministração"])),
 mk("Dupla A",["Ministração"],{pairedMinistry:true,partnerId:"Dupla B"}),
 mk("Dupla B",["Ministração"],{pairedMinistry:true,partnerId:"Dupla A"}),
 mk("Guitarra A",["Guitarra"],{secondary:[{instrument:"Violão",level:"Boa",enabled:true}]}),
 mk("Guitarra B",["Guitarra"]),
 mk("Baixo A",["Baixo"]),mk("Bateria A",["Bateria"]),mk("Bateria B",["Bateria"]),
 mk("Teclado A",["Teclado"],{bandDays:[2],bandBlockedDays:[0],bandMax:2}),
 mk("Teclado B",["Teclado"],{bandDays:[0,4]}),
 mk("Violão A",["Violão"])
];
const month="2027-01";d.events=generateMonth(month,d);
d.availability.push({member:"Guitarra A",date:"2027-01-03",status:"Indisponível",notes:"teste"});
const result=suggestMonth(d,month);
const events=result.events;
assert.equal(events.length,13);
const sunday=events.filter(e=>weekday(e.date)===0).flatMap(e=>e.ministers);
assert.equal(new Set(sunday).size,sunday.length,"rodízio de domingo");
for(const e of events){
 assert.equal(e.ministers.includes("Dupla A"),e.ministers.includes("Dupla B"));
 assert.equal(new Set(e.band).size,e.band.length);
 assert(!e.band.some(id=>e.ministers.includes(id)));
 assert(!e.bandAssignments?.some(a=>a.level!=="Principal"));
 if(weekday(e.date)===0)assert(!e.band.includes("Teclado A"));
 if(e.date==="2027-01-03")assert(!e.band.includes("Guitarra A"));
}
assert(events.filter(e=>e.band.includes("Teclado A")).length<=2);
const ceia=defaultEvent("2027-01-10");
const track=()=>({id:crypto.randomUUID(),songId:"x",versionId:"v",minister:"x",key:"",modulation:"",notes:"",played:false});
assert.equal(repertoireReview(ceia).warnings.length,4);
ceia.setlist=[{...track(),category:"Ministração",durationMin:10},{...track(),category:"Ministração",durationMin:12},{...track(),category:"Harpa Cristã",harpaNumber:599},{...track(),category:"Ceia"}];
assert.equal(repertoireReview(ceia).ready,true);
ceia.setlist[2].harpaNumber=600;
assert.equal(repertoireReview(ceia).ready,false);
const imported=parseText("05/01/2027;Culto da Vitória;19:30\n07/01/2027;Culto de Ensino da Palavra;19:30","19:30");
assert.equal(imported.length,2);
assert.equal(imported[0].date,"2027-01-05");
console.log("OK — rodízio, disponibilidades, formação, repertório e importador CSV.")
