import assert from "node:assert/strict";
import {authRoute,getUser,sign,verify,type Env,type User,isOwner} from "../worker/auth";
import {GET,POST} from "../worker/portal";
import {emptyPortal} from "../lib/initial-data";
import type {Data} from "../lib/model";

async function test(){
 const origin="https://logos-test.example";
 // Values below are synthetic, limited to the test harness. No real credential.
 const env={PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:"test-client",GOOGLE_CLIENT_SECRET:"test",ADMIN_EMAIL:"owner@example.test",SESSION_SECRET:"test-only-session-secret-012345678901"} as Env;
 let row:{owner:string;payload:string;revision:number}|null=null;
 env.DB={prepare(sql:string){let args:any[]=[];return {bind(...v:any[]){args=v;return this},async first(){return row?structuredClone(row):null},async run(){if(sql.startsWith("INSERT")){if(!row)row={owner:args[1],payload:args[2],revision:0};return {meta:{changes:1}}}if(sql.startsWith("UPDATE")&&row&&row.revision===args[2]){row.payload=args[0];row.revision++;return {meta:{changes:1}}}return {meta:{changes:0}}}}}} as unknown as D1Database;
 const owner:User={userId:"google:owner",email:"owner@example.test",displayName:"Admin QA",fullName:"Admin QA"};
 const guest:User={userId:"google:guest",email:"guest@example.test",displayName:"Convidado QA",fullName:"Convidado QA"};
 const ownerToken=await sign(owner,600,env),guestToken=await sign(guest,600,env);
 function req(token?:string,body?:any,from=origin){return new Request(origin+"/api/portal",{method:body?"POST":"GET",headers:{...(token?{Cookie:"__Host-logos_session="+token}:{}),...(body?{Origin:from,"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})})}
 assert.equal((await GET(req(),env)).status,401);
 assert.equal((await GET(req(guestToken),env)).status,503,"Convidado não pode inicializar banco e se apropriar");
 assert.equal(await getUser(req(ownerToken+"tampered"),env),null);
 assert.equal(await verify(await sign(owner,-10,env),env),null);
 assert.equal(isOwner(owner,env),true);assert.equal(isOwner(owner,{...env,ADMIN_EMAIL:"new-owner@example.test"}),false);
 const login=await authRoute(new Request(origin+"/auth/login"),env);
 assert.equal(login.status,303);const authUrl=new URL(login.headers.get("Location")!);assert.equal(authUrl.hostname,"accounts.google.com");assert.equal(authUrl.searchParams.get("code_challenge_method"),"S256");assert.match(login.headers.get("Set-Cookie")!,/HttpOnly/);
 assert.equal((await authRoute(new Request(origin+"/auth/callback?state=attacker&code=fake"),env)).headers.get("Location"),"/?login=cancelado");
 assert.equal((await authRoute(new Request(origin+"/auth/logout",{method:"POST",headers:{Origin:"https://attacker.test"}}),env)).status,403);
 const a=await GET(req(ownerToken),env);assert.equal(a.status,200);let av=await a.json() as any;assert.equal(av.access,"admin");assert.equal(av.data.members.length,0);assert.equal(av.data.events.length,0);
 let g=await (await GET(req(guestToken),env)).json() as any;assert.equal(g.access,"pending");assert.equal(g.data.members.length,0);assert.equal(g.data.events.length,0);
 assert.equal((await POST(req(guestToken,{action:"replace",revision:av.revision,data:av.data}),env)).status,403);
 assert.equal((await POST(req(ownerToken,{action:"replace",revision:av.revision,data:av.data},"https://attacker.test"),env)).status,403);
 const data=emptyPortal();data.members.push({id:"test-minister",name:"Ministro de teste",skills:["Ministração"],status:"Ativo",notes:""});const restore=await POST(req(ownerToken,{action:"restoreBackup",revision:av.revision,data:{...data,accounts:[{userId:"old-provider",name:"Antigo",email:"old@example.test",status:"Aprovado"}]}}),env);assert.equal(restore.status,200);av=await restore.json();assert.equal(av.data.accounts.length,0);
 g=await (await POST(req(guestToken,{action:"register",revision:av.revision,name:"QA",skills:["Ministração"],secondary:[]}),env)).json() as any;assert.equal(g.access,"pending");
 av=await (await GET(req(ownerToken),env)).json() as any;const account=av.data.accounts.find((a:any)=>a.userId===guest.userId);account.memberId=av.data.members.find((m:any)=>m.name==="Ministro de teste").id;account.status="Aprovado";
 const approved=await POST(req(ownerToken,{action:"replace",revision:av.revision,data:av.data}),env);assert.equal(approved.status,200);
 g=await (await GET(req(guestToken),env)).json() as any;assert.equal(g.access,"member");
 const bulk=await POST(req(guestToken,{action:"availabilityBulk",revision:g.revision,dates:["2027-01-05","2027-01-12"]}),env);assert.equal(bulk.status,200);g=await bulk.json();assert.equal(g.data.availability.length,2);
 av=await (await GET(req(ownerToken),env)).json() as any;av.data.accounts.find((a:any)=>a.userId===guest.userId).status="Revogado";assert.equal((await POST(req(ownerToken,{action:"replace",revision:av.revision,data:av.data}),env)).status,200);g=await (await GET(req(guestToken),env)).json() as any;assert.equal(g.access,"pending");assert.equal(g.data.events.length,0);
 console.log("OK — bootstrap protegido, login/PKCE, cookie, CSRF, backup, aprovação, indisponibilidades e revogação.");
}
test().catch(e=>{console.error(e);process.exitCode=1});
