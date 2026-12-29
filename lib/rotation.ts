import {Data,Event,Member,Assignment,Formation,weekday,isCeia,isSunday,normalized,defaultFormations} from "./model";
type Result={events:Event[],warnings:string[],changed:number};
const uniq=(a:string[])=>Array.from(new Set(a));
const all=(e:Event)=>uniq([...e.ministers,...e.band]);
const ms=(d:string)=>Date.parse(d+"T12:00:00Z");
const live=(e:Event)=>e.status!=="Cancelado";
const roleEvents=(es:Event[],member:string,kind:"minister"|"band",month:string,id:string)=>es.filter(e=>e.id!==id&&live(e)&&e.status!=="Histórico"&&e.kind!=="Ensaio"&&e.date.startsWith(month)&&(kind==="minister"?e.ministers:e.band).includes(member));
const count=(es:Event[],m:string,kind:"minister"|"band",month:string,id:string)=>roleEvents(es,m,kind,month,id).length;
function availability(d:Data,m:Member,e:Event,kind:"minister"|"band"){
 const av=d.availability.find(a=>a.member===m.id&&a.date===e.date);
 if(av?.status==="Indisponível")return false;
 // An explicitly blocked weekday is absolute; other customary day limits can be overridden by confirmed availability.
 if(kind==="band"&&m.bandBlockedDays?.includes(weekday(e.date)))return false;
 if(av?.status==="Disponível"||av?.status==="Preferência")return true;
 const allowed=kind==="minister"?m.ministerDays:m.bandDays;
 return !allowed||allowed.includes(weekday(e.date));
}
function eligible(d:Data,es:Event[],m:Member,e:Event,kind:"minister"|"band",current:Event){
 if(m.status!=="Ativo"||!availability(d,m,e,kind))return false;
 const month=e.date.slice(0,7),same=kind==="minister"?current.band:current.ministers;
 if(!d.settings.allowDualRole&&same.includes(m.id))return false;
 const roleLimit=kind==="minister"?(m.ministerMax??d.settings.maxMonthly):(m.bandMax??d.settings.maxBandMonthly??10);
 if(count(es,m.id,kind,month,e.id)>=roleLimit)return false;
 const total=es.filter(x=>x.id!==e.id&&live(x)&&x.status!=="Histórico"&&x.date.startsWith(month)&&all(x).includes(m.id)).length;
 if(total>=(m.totalMax??d.settings.maxTotalMonthly??12))return false;
 if(es.some(x=>x.id!==e.id&&live(x)&&all(x).includes(m.id)&&x.date===e.date))return false;
 const gap=d.settings.restDays;
 if(gap>0&&es.some(x=>x.id!==e.id&&live(x)&&x.kind!=="Ensaio"&&all(x).includes(m.id)&&Math.abs(ms(x.date)-ms(e.date))/86400000<gap))return false;
 return true;
}
const category=(e:Event)=>isCeia(e)?"ceia":isSunday(e)?"domingo":weekday(e.date)===6?"sábado":"semana";
const last=(es:Event[],m:string,e:Event,f:(x:Event)=>boolean)=>es.filter(x=>live(x)&&x.kind!=="Ensaio"&&x.date<e.date&&x.ministers.includes(m)&&f(x)).reduce((n,x)=>Math.max(n,ms(x.date)),0);
const daysSince=(n:number,e:Event)=>n?Math.max(0,Math.min(365,(ms(e.date)-n)/86400000)):500;
function chooseMinisters(d:Data,es:Event[],e:Event){
 const candidates=d.members.filter(m=>m.skills.includes("Ministração")&&eligible(d,es,m,e,"minister",e));
 const units:Member[][]=[];
 for(const m of candidates){if(m.pairedMinistry){const partner=candidates.find(x=>x.id===m.partnerId&&x.pairedMinistry);if(!partner||units.some(u=>u.some(p=>p.id===m.id)))continue;units.push([m,partner])}else units.push([m])}
 const score=(unit:Member[])=>{
  const oldest=(f:(x:Event)=>boolean)=>Math.min(...unit.map(m=>daysSince(last(es,m.id,e,f),e)));
  const typ=oldest(x=>category(x)===category(e));
  const sunday=oldest(x=>isSunday(x));
  const recent=oldest(()=>true);
  const month=e.date.slice(0,7);
  const priorSame=es.filter(x=>x.id!==e.id&&live(x)&&x.status!=="Histórico"&&x.date.startsWith(month)&&(isSunday(e)?isSunday(x):category(x)===category(e))&&x.ministers.some(id=>unit.some(m=>m.id===id))).length;
  const countSum=unit.reduce((n,m)=>n+count(es,m.id,"minister",month,e.id),0)/unit.length;
  const partner=unit.some(m=>m.partnerId&&e.band.includes(m.partnerId))?4:0;
  // First avoid repeating the same minister on Sundays / same category this month, then longest gap.
  return -priorSame*100000+typ*4+(isSunday(e)?sunday*2:0)+recent*.25-countSum*40+(d.settings.preferCouples?partner:0);
 };
 return units.sort((a,b)=>score(b)-score(a)||a[0].name.localeCompare(b[0].name,"pt-BR"))[0]?.map(m=>m.id)||[];
}
function qualifications(m:Member,instrument:string,d:Data):Assignment["level"]|null{
 if(m.skills.includes(instrument))return "Principal";
 const s=m.secondary?.find(s=>s.instrument===instrument&&s.enabled);
 if(!s)return null;
 if(s.level==="Boa"&&d.settings.useSecondary)return "Secundária";
 if(s.level==="Emergencial"&&d.settings.useEmergency)return "Emergencial";
 return null;
}
function chooseBand(d:Data,es:Event[],e:Event):{assignments:Assignment[],formation?:Formation,score:number}{
 const formations=(d.settings.formations||defaultFormations).filter(f=>f.enabled&&f.instruments.length>0);
 const month=e.date.slice(0,7);
 let best:{assignments:Assignment[],formation?:Formation,score:number}={assignments:[],score:-Infinity};
 const active=d.members.filter(m=>eligible(d,es,m,e,"band",e));
 const formationCounts=(f:Formation)=>es.filter(x=>x.id!==e.id&&x.date.startsWith(month)&&x.formationId===f.id&&live(x)).length;
 for(const [idx,f] of formations.entries()){
  // Each instrument must have a different musician. Incomplete formations remain explicit.
  const options=f.instruments.map(instrument=>active.flatMap(m=>{const level=qualifications(m,instrument,d);return level?[{member:m.id,instrument,level}]:[]}));
  function recur(i:number,assigned:Assignment[],used:Set<string>,score:number){
   if(i===f.instruments.length){
    const filled=assigned.length===f.instruments.length;
    const included=new Set([...e.ministers,...assigned.map(x=>x.member)]);
    const couples=d.settings.preferCouples?assigned.filter(a=>{const p=d.members.find(m=>m.id===a.member)?.partnerId;return p&&included.has(p)}).length*14:0;
    const v=(filled?10000:0)+assigned.length*500+score+couples-idx*12-(d.settings.rotateFormations?formationCounts(f)*28:0);
    if(v>best.score)best={assignments:[...assigned],formation:f,score:v};return
   }
   for(const a of options[i])if(!used.has(a.member)){
    const m=d.members.find(x=>x.id===a.member)!;
    const n=count(es,m.id,"band",month,e.id);
    const total=es.filter(x=>x.id!==e.id&&live(x)&&x.status!=="Histórico"&&x.date.startsWith(month)&&all(x).includes(m.id)).length;
    const primary=a.level==="Principal"?55:a.level==="Secundária"?-60:-150;
    // For bass/guitar favor the dedicated primary player even when secondary skills are available.
    const dedicated=(a.instrument==="Baixo"&&normalized(m.name)==="felipe"||a.instrument==="Guitarra"&&normalized(m.name)==="bruno")?32:0;
    const prev=es.filter(x=>x.id!==e.id&&live(x)&&x.date<e.date&&x.band.includes(m.id)).sort((a,b)=>b.date.localeCompare(a.date))[0];
    const gap=prev?Math.min(14,(ms(e.date)-ms(prev.date))/86400000):14;
    const preference=d.availability.some(x=>x.member===m.id&&x.date===e.date&&x.status==="Preferência")?8:0;
    used.add(a.member);assigned.push(a);recur(i+1,assigned,used,score+primary+dedicated-n*13-total*4+gap+preference);assigned.pop();used.delete(a.member)
   }
   recur(i+1,assigned,used,score-400);
  }
  recur(0,[],new Set(),0)
 }
 return best;
}
export function suggestMonth(data:Data,month:string,replace=false):Result{
 const events=structuredClone(data.events);const warnings:string[]=[];let changed=0;
 const targets=events.filter(e=>e.date.startsWith(month)&&e.kind!=="Ensaio"&&["A confirmar","Rascunho"].includes(e.status)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
 if(replace)for(const e of targets){if(!e.setlist.length&&!e.confirmed.length){e.ministers=[];e.band=[];e.bandAssignments=[];e.formationId=undefined;e.confirmed=[]}}
 for(const e of targets){
  const notes:string[]=[];
  if(e.needMinister&&!e.ministers.length)e.ministers=chooseMinisters(data,events,e);
  if(e.needMinister&&!e.ministers.length)notes.push("Sem ministro elegível: revisar disponibilidade ou limites.");
  if(e.needMinister&&weekday(e.date)!==0&&e.ministers.some(id=>!data.members.find(m=>m.id===id)?.weekdaysConfirmed&&!data.availability.some(a=>a.member===id&&a.date===e.date&&a.status==="Disponível")))notes.push("Confirmar disponibilidade do ministro para este dia de semana.");
  if(e.needBand&&!e.band.length){const chosen=chooseBand(data,events,e);e.bandAssignments=chosen.assignments;e.band=chosen.assignments.map(a=>a.member);e.formationId=chosen.formation?.id;const missing=chosen.formation?.instruments.filter(i=>!chosen.assignments.some(a=>a.instrument===i))||[];if(missing.length)notes.push("Formação incompleta: "+missing.join(", ")+".");if(!chosen.formation)notes.push("Nenhuma formação mínima habilitada.");if(chosen.assignments.some(a=>a.level!=="Principal"))notes.push("Competência secundária utilizada; confirme com a liderança.")}
  else if(e.needBand&&e.band.length&&!e.bandAssignments?.length)notes.push("Equipe manual mantida; informe os instrumentos para validar a formação.");
  if(e.needBand&&!e.band.length)notes.push("Banda sem músicos elegíveis.");
  e.suggestionNotes=notes;changed++;
  for(const n of notes)warnings.push(e.date+" · "+n);
 }
 return {events,warnings,changed};
}
export function repertoireReview(e:Event){
 if(e.kind==="Ensaio"||!e.needMinister)return {ready:true,minutes:0,total:0,warnings:[] as string[]};
 const songs=e.setlist.filter(t=>(t.category||"Ministração")==="Ministração");
 const minutes=songs.reduce((n,t)=>n+(t.durationMin||0),0);
 const warnings:string[]=[];
 if(songs.length<2)warnings.push("Pelo menos 2 louvores na ministração.");
 if(songs.some(t=>!t.durationMin)||minutes<20||minutes>25)warnings.push("Informe as durações e planeje de 20 a 25 min na ministração.");
 if(isSunday(e)&&!e.setlist.some(t=>t.category==="Harpa Cristã"&&(t.harpaNumber||0)>=1&&(t.harpaNumber||0)<=599))warnings.push("Domingo: informe um hino da Harpa Cristã (nº 1–599).");
 if(isCeia(e)&&!e.setlist.some(t=>t.category==="Ceia"))warnings.push("Ceia: registre mais 1 louvor para o momento após a pregação.");
 return {ready:!warnings.length||!!e.rulesExceptionReason?.trim(),minutes,total:songs.length,warnings};
}
