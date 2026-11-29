import {hasAdminSession} from '../lib/admin-session.js';
// Store only the site, Madrid calendar day and aggregate count.
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const hosts=["ally-community.pages.dev","ally-community-foro.pages.dev"];
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export async function onRequest({request,env}) {
  const url=new URL(request.url);
  if (!hosts.includes(url.hostname) || request.method!=='POST' || request.headers.get('Origin')!==url.origin || (request.headers.has('Sec-Fetch-Site') && request.headers.get('Sec-Fetch-Site')!=='same-origin')) return new Response(null,{status:403,headers});
  if (request.cf?.botManagement?.verifiedBot || /bot\b|crawler|spider|headless|curl\b|wget\b/i.test(request.headers.get('User-Agent')||'')) return new Response(null,{status:204,headers});
  if (!env.ALLY_ANALYTICS) return new Response(null,{status:503,headers});
  try {
    if(request.headers.get('Cookie')?.includes('__Host-ally_session=')&&!env.DB)return new Response(null,{status:503,headers});
    if(await hasAdminSession(request,env))return new Response(null,{status:204,headers});
    await env.ALLY_ANALYTICS.prepare("INSERT INTO daily_visits(site,day,visits) VALUES(?,?,1) ON CONFLICT(site,day) DO UPDATE SET visits=visits+1").bind('community',day()).run();
    return new Response(null,{status:204,headers});
  } catch { return new Response(null,{status:503,headers}); }
}
