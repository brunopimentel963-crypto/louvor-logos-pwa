export type Secondary={instrument:string,level:"Boa"|"Emergencial",enabled:boolean};
export type Member={id:string,name:string,skills:string[],status:string,historical?:boolean,notes:string,leadership?:"Líder"|"Líder auxiliar"|"Integrante",secondary?:Secondary[],ministerDays?:number[],bandDays?:number[],bandBlockedDays?:number[],ministerMax?:number,bandMax?:number,totalMax?:number,partnerId?:string,pairedMinistry?:boolean,weekdaysConfirmed?:boolean};
export type Assignment={member:string,instrument:string,level:"Principal"|"Secundária"|"Emergencial"};
export type Formation={id:string,name:string,instruments:string[],enabled:boolean};
export type Settings={defaultTime:string,maxMonthly:number,restDays:number,bandSize:number,maxBandMonthly?:number,maxTotalMonthly?:number,formations?:Formation[],useSecondary?:boolean,useEmergency?:boolean,rotateFormations?:boolean,preferCouples?:boolean,allowDualRole?:boolean,reminderPeriod?:"day"|"week",reminderTime?:string};
export type Track={id:string,songId:string,versionId:string,minister:string,key:string,modulation:string,notes:string,played:boolean,category?:"Ministração"|"Harpa Cristã"|"Ceia",durationMin?:number,harpaNumber?:number};
export type Event={id:string,date:string,time:string,title:string,needMinister:boolean,needBand:boolean,ministers:string[],band:string[],status:string,notes:string,confirmed:string[],setlist:Track[],source?:string,kind?:"Culto"|"Ensaio",rehearsalTime?:string,rehearsalLocation?:string,formationId?:string,bandAssignments?:Assignment[],rulesExceptionReason?:string,suggestionNotes?:string[]};
export type Version={id:string,url:string,artist:string,chordUrl:string,originalKey:string};
export type Song={id:string,title:string,theme:string[],keywords:string,versions:Version[]};
export type Availability={member:string,date:string,status:string,notes:string};
export type Swap={id:string,eventId:string,member:string,reason:string,status:string};
export type Feedback={id:string,date:string,member:string,load:string,notes:string};
export type Account={userId:string,name:string,email:string,memberId:string,status:string,role:string};
export type Data={members:Member[],events:Event[],songs:Song[],availability:Availability[],swaps:Swap[],feedback:Feedback[],settings:Settings,accounts:Account[],notices:{id:string,title:string,text:string,date?:string,priority?:boolean}[],schemaVersion?:number};
export const uid=()=>crypto.randomUUID();
export const normalized=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function today(){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}
export const types=["Culto da Vitória","Culto de Ensino da Palavra","Culto da Família","Ceia do Senhor","Culto das Mulheres Vitoriosas","Culto dos Homens Fortes","Culto de Jovens (GERAL)","Culto do Ministério Infantil (MIL)","Culto de Evangelismo e Missões","Cantata de Natal","Culto da Virada","Outro"];
export const skills=["Ministração","Vocal","Música","Teclado","Piano","Violão","Guitarra","Baixo","Bateria","Percussão","Saxofone","Violino","Outro instrumento"];
export const instruments=skills.filter(s=>!["Ministração","Vocal","Música"].includes(s));
export const weekdays=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
export const defaultFormations:Formation[]=[
{id:"f1",name:"Trio base",instruments:["Guitarra","Baixo","Bateria"],enabled:true},
{id:"f2",name:"Guitarra + teclado",instruments:["Guitarra","Teclado","Bateria"],enabled:true},
{id:"f3",name:"Guitarra + violão",instruments:["Guitarra","Violão","Bateria"],enabled:true},
{id:"f4",name:"Violão + teclado",instruments:["Violão","Teclado","Bateria"],enabled:true},
];
export const weekday=(date:string)=>new Date(date+"T12:00:00").getDay();
export const isCeia=(e:Event)=>normalized(e.title).includes("ceia");
export const isSunday=(e:Event)=>weekday(e.date)===0;
export const themes=["Adoração","Celebração","Ceia","Gratidão","Fé","Esperança","Espírito Santo","Oração","Consolo","Salvação","Cruz","Santidade","Família","Missões","Vitória","Natal"];
export const keys=["","C","C# / Db","D","D# / Eb","E","F","F# / Gb","G","G# / Ab","A","A# / Bb","B","Cm","C#m / Dbm","Dm","D#m / Ebm","Em","Fm","F#m / Gbm","Gm","G#m / Abm","Am","A#m / Bbm","Bm"];
export const dateText=(s:string)=>s?new Date(s+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"}):"–";
export const monthText=(s:string)=>new Date(s+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
export function defaultEvent(date:string,time="19:30"):Event{const d=new Date(date+"T12:00:00"),day=d.getDay(); return {id:uid(),date,time,title:day===2?types[0]:day===4?types[1]:day===0&&d.getDate()>=8&&d.getDate()<=14?types[3]:types[2],needMinister:true,needBand:true,ministers:[],band:[],status:"A confirmar",notes:"",confirmed:[],setlist:[],kind:"Culto",rehearsalTime:[0,6].includes(day)?"17:30":"",rehearsalLocation:"Igreja",bandAssignments:[]}}
export function generateMonth(month:string,data:Data){const [y,m]=month.split("-").map(Number),result:Event[]=[];for(let day=1;day<=new Date(y,m,0).getDate();day++){const date=month+"-"+String(day).padStart(2,"0");if([0,2,4].includes(new Date(date+"T12:00:00").getDay())&&!data.events.some(e=>e.date===date&&e.kind!=="Ensaio"&&e.status!=="Histórico"))result.push(defaultEvent(date,data.settings.defaultTime))}return result}
export function youtubeId(url:string){try{const u=new URL(url); if(u.protocol!=="https:"&&u.protocol!=="http:")return ""; const h=u.hostname.replace(/^www\./,"");const id=h==="youtu.be"?u.pathname.split("/")[1]:["youtube.com","m.youtube.com","music.youtube.com"].includes(h)?u.searchParams.get("v")||u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]:"";return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:""}catch{return ""}}
export function safeLink(url:string){try{const u=new URL(url);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
