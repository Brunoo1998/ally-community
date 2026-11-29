import {hasAdminSession} from '../../lib/admin-session.js';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const digest=async(value)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
export async function onRequest({request,env}) {
  if(request.method!=='GET')return json({error:'Método no permitido.'},405);
  const authorization=request.headers.get('Authorization')||'';
  if(authorization){
    if(!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return json({error:'Administración deshabilitada.'},503);
    if(!authorization.startsWith('Bearer ')||authorization.length>512)return json({error:'Acceso reservado.'},401);
    const [expected,actual]=await Promise.all([digest(env.ADMIN_TOKEN),digest(authorization.slice(7))]);
    let mismatch=0;for(let i=0;i<expected.length;i++)mismatch|=expected[i]^actual[i];
    if(mismatch)return json({error:'Acceso reservado.'},401);
  }else{
    try{if(!await hasAdminSession(request,env))return json({error:'Acceso reservado.'},401);}
    catch{return json({error:'Estadísticas no disponibles.'},503);}
  }
  if(!env.ALLY_ANALYTICS)return json({error:'Estadísticas no disponibles.'},503);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const shift=n=>{const d=new Date(today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
  const yesterday=shift(-1),week=shift(-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7)),month=today.slice(0,7)+'-01';
  try {
    const db=env.ALLY_ANALYTICS;
    const {results:totals}=await db.prepare("SELECT site,SUM(visits) AS total,SUM(CASE WHEN day=? THEN visits ELSE 0 END) AS today,SUM(CASE WHEN day=? THEN visits ELSE 0 END) AS yesterday,SUM(CASE WHEN day>=? AND day<=? THEN visits ELSE 0 END) AS week,SUM(CASE WHEN day>=? AND day<=? THEN visits ELSE 0 END) AS month FROM daily_visits GROUP BY site").bind(today,yesterday,week,today,month,today).all();
    const {results:daily}=await db.prepare("SELECT site,day,visits FROM daily_visits WHERE day>=? AND day<=? ORDER BY day").bind(shift(-29),today).all();
    return json({today,totals,daily});
  }catch{return json({error:'Estadísticas no disponibles.'},503);}
}
