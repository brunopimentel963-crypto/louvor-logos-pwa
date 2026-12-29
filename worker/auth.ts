export interface Env {
  DB: D1Database; ASSETS: Fetcher;
  PUBLIC_ORIGIN?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string; ADMIN_EMAIL?: string;
}
export type User = {userId:string; email:string; displayName:string; fullName:string|null};
const enc=new TextEncoder(), dec=new TextDecoder();
const sessionName="__Host-logos_session", stateName="__Host-logos_oauth";
const b64=(v:Uint8Array)=>btoa(String.fromCharCode(...v)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const unb64=(v:string)=>Uint8Array.from(atob(v.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-v.length%4)%4)),c=>c.charCodeAt(0));
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
type Signed<T>={value:T;exp:number};
async function key(env:Env){if(!env.SESSION_SECRET||env.SESSION_SECRET.length<32)throw Error("SESSION_SECRET ausente");return crypto.subtle.importKey("raw",enc.encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])}
export async function sign<T>(value:T,seconds:number,env:Env){
  const p=b64(enc.encode(JSON.stringify({value,exp:Math.floor(Date.now()/1000)+seconds})));
  const s=b64(new Uint8Array(await crypto.subtle.sign("HMAC",await key(env),enc.encode(p))));
  return p+"."+s;
}
export async function verify<T>(token:string|undefined,env:Env):Promise<T|null>{
  try { if(!token||token.length>8000)return null;const parts=token.split(".");if(parts.length!==2)return null;
    if(!await crypto.subtle.verify("HMAC",await key(env),unb64(parts[1]),enc.encode(parts[0])))return null;
    const obj=JSON.parse(dec.decode(unb64(parts[0]))) as Signed<T>;
    return Number.isFinite(obj.exp)&&obj.exp>Math.floor(Date.now()/1000)?obj.value:null;
  }catch{return null}
}
function cookieValue(req:Request,name:string){return (req.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="))?.slice(name.length+1)}
function cookie(name:string,value:string,maxAge:number){return name+"="+value+"; Path=/; Max-Age="+maxAge+"; Secure; HttpOnly; SameSite=Lax"}
export function isOwner(u:User,env:Env){return !!env.ADMIN_EMAIL&&u.email.toLowerCase()===env.ADMIN_EMAIL.trim().toLowerCase()}
export function configured(env:Env){return !!(env.PUBLIC_ORIGIN?.startsWith("https://")&&env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET&&env.SESSION_SECRET&&env.SESSION_SECRET.length>=32&&env.ADMIN_EMAIL)}
export async function getUser(req:Request,env:Env):Promise<User|null>{
  if(!configured(env)||new URL(req.url).origin!==env.PUBLIC_ORIGIN)return null;
  const u=await verify<User>(cookieValue(req,sessionName),env);
  return u&&typeof u.userId==="string"&&u.userId.startsWith("google:")&&typeof u.email==="string"&&typeof u.displayName==="string"?u:null;
}
const noStore={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
function redirect(location:string,cookies:string[]=[]){const h=new Headers({...noStore,Location:location});for(const c of cookies)h.append("Set-Cookie",c);return new Response(null,{status:303,headers:h})}
function failure(msg:string,status=400){return new Response(msg,{status,headers:{...noStore,"Content-Type":"text/plain; charset=utf-8"}})}
export async function authRoute(req:Request,env:Env){
  const url=new URL(req.url);
  if(!configured(env)||url.origin!==env.PUBLIC_ORIGIN)return failure("O login ainda não foi configurado. Aguarde a implantação do portal.",503);
  if(url.pathname==="/auth/login"&&req.method==="GET"){
    const state=random(), verifier=random(), challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(verifier))));
    const p=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID!,redirect_uri:env.PUBLIC_ORIGIN+"/auth/callback",response_type:"code",scope:"openid email profile",state,code_challenge:challenge,code_challenge_method:"S256",prompt:"select_account"});
    return redirect("https://accounts.google.com/o/oauth2/v2/auth?"+p,[cookie(stateName,await sign({state,verifier},600,env),600)]);
  }
  if(url.pathname==="/auth/callback"&&req.method==="GET"){
    const clear=cookie(stateName,"",0);
    const s=await verify<{state:string;verifier:string}>(cookieValue(req,stateName),env);
    if(url.searchParams.has("error")||!s||!url.searchParams.get("code")||url.searchParams.get("state")!==s.state)return redirect("/?login=cancelado",[clear]);
    try{
      const token=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:url.searchParams.get("code")!,client_id:env.GOOGLE_CLIENT_ID!,client_secret:env.GOOGLE_CLIENT_SECRET!,redirect_uri:env.PUBLIC_ORIGIN+"/auth/callback",grant_type:"authorization_code",code_verifier:s.verifier}),signal:AbortSignal.timeout(10000)});
      if(!token.ok)throw Error("token");
      const {access_token}=await token.json() as {access_token?:string};
      if(!access_token)throw Error("missing token");
      const res=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+access_token},signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error("userinfo");
      const info=await res.json() as {sub?:string;email?:string;email_verified?:boolean;name?:string};
      if(!info.sub||!info.email||info.email_verified!==true)throw Error("unverified email");
      const u:User={userId:"google:"+info.sub,email:info.email.toLowerCase(),displayName:info.name||info.email,fullName:info.name||null};
      return redirect("/",[clear,cookie(sessionName,await sign(u,43200,env),43200)]);
    }catch{return redirect("/?login=erro",[clear])}
  }
  if(url.pathname==="/auth/logout"&&req.method==="POST"){
    if(req.headers.get("Origin")!==env.PUBLIC_ORIGIN)return failure("Origem inválida.",403);
    return redirect("/",[cookie(sessionName,"",0),cookie(stateName,"",0)]);
  }
  return failure("Rota não encontrada.",404)
}
