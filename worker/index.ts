import {authRoute,configured,type Env} from "./auth";
import * as portal from "./portal";
import * as metadata from "./metadata";
export default {async fetch(req:Request,env:Env):Promise<Response>{
 const p=new URL(req.url).pathname;
 if(p.startsWith("/auth/"))return authRoute(req,env);
 if(p==="/api/portal"){
  if(!configured(env))return Response.json({error:"Infraestrutura ainda não configurada."},{status:503,headers:{"Cache-Control":"no-store"}});
  if(req.method==="GET")return portal.GET(req,env);
  if(req.method==="POST"){if(Number(req.headers.get("content-length")||"0")>2_000_000)return new Response("Arquivo grande demais",{status:413});return portal.POST(req,env)}
 }
 if(p==="/api/metadata"&&req.method==="GET")return metadata.GET(req,env);
 if(p.startsWith("/api/"))return Response.json({error:"Rota não encontrada."},{status:404,headers:{"Cache-Control":"no-store"}});
 return env.ASSETS.fetch(req);
}};
