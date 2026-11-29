// Only an active, unblocked, server-authenticated profile device can administer.
export const isAdminDevice=(who,device,timestamp)=>Boolean(who?.role==='admin'&&device&&device.expires>timestamp&&who.blocked_until<=timestamp);
export async function hasAdminSession(request,env){
  const cookie=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ally_session=([a-f0-9]{64})(?=;|$)/)?.[1];
  if(!cookie||!env.DB)return false;
  const credential=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cookie))),v=>v.toString(16).padStart(2,'0')).join('');
  const timestamp=Math.floor(Date.now()/1000);
  const row=await env.DB.prepare("SELECT p.role,s.blocked_until,d.expires FROM profile_devices d JOIN profiles p ON p.owner=d.owner JOIN sessions s ON s.id=p.owner WHERE d.id=?").bind(credential).first();
  return isAdminDevice(row,row,timestamp);
}
