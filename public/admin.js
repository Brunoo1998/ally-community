let key;
const authHeaders=()=>key?{Authorization:'Bearer '+key}:{};
const panel=document.querySelector('#panel'), status=document.querySelector('#status'), login=document.querySelector('#login');
function make(parent,tag,text){
  const node=document.createElement(tag);node.textContent=text||'';parent.append(node);return node;
}
function input(parent,label,value,type='text'){
  const node=make(make(parent,'label',label),'input');node.type=type;
  if(type==='checkbox')node.checked=!!value;else node.value=value??'';
  return node;
}
async function api(path='',data){
  const headers=authHeaders();
  if(data!==undefined)headers['Content-Type']='application/json';
  const response=await fetch('/api/admin'+path,{headers,...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})});
  const result=await response.json();
  if(!response.ok){
    if(response.status===401){key=undefined;panel.hidden=true;panel.replaceChildren();login.hidden=false;}
    throw Object.assign(Error(result.error||'No se pudo completar la solicitud.'),{status:response.status});
  }
  return result;
}
async function attempt(fn){
  try{status.textContent='';await fn();}
  catch(error){status.textContent=error.message;}
}
function button(parent,label,fn){
  const node=make(parent,'button',label);node.type='button';
  if(/^(Eliminar|Bloquear)/.test(label))node.dataset.variant='danger';
  else if(/^(Guardar|Crear categoría|Publicar)/.test(label))node.dataset.variant='action';
  else if(/^(Ocultar|Cerrar denuncia)/.test(label))node.dataset.variant='quiet';
  node.onclick=()=>attempt(async()=>{
    node.disabled=true;
    try{await fn();}finally{node.disabled=false;}
  });
}
function change(parent,label,route,data){button(parent,label,async()=>{await api(route,typeof data==='function'?data():data);await load();});}
function group(parent,label){
  const details=make(parent,'details');make(details,'summary',label);return details;
}
function list(parent,rows,kind){
  for(const item of rows){
    const box=make(parent,'article');box.className='comment';
    make(box,'h3',item.title||'Comentario #'+item.id);
    make(box,'p',item.status+' · '+item.body);
    if(item.photoCount)button(box,'Ver fotos ('+item.photoCount+')',async()=>{
      const gallery=make(box,'div');gallery.className='photo-gallery';
      for(let i=0;i<item.photoCount;i++){
        const response=await fetch('/api/photos/'+kind+'/'+item.id+'?moderation=1&index='+i,{headers:authHeaders()});
        if(!response.ok)throw Error('No se pudo cargar la foto.');
        const url=URL.createObjectURL(await response.blob()),img=make(gallery,'img');img.alt='Foto adjunta '+(i+1);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
      }
    });
    if(item.status==='deleted')continue;
    for(const [label,value] of [['Publicar','public'],['Ocultar','hidden'],['Eliminar','deleted']])
      change(box,label,'/'+kind,()=>{if(value==='deleted'&&!confirm('¿Eliminar el contenido?'))throw Error('Eliminación cancelada.');return {id:item.id,status:value};});
    if(kind==='post'){
      change(box,item.pinned?'Desfijar':'Fijar','/post',{id:item.id,pinned:!item.pinned,closed:!!item.closed});
      change(box,item.closed?'Reabrir':'Cerrar debate','/post',{id:item.id,pinned:!!item.pinned,closed:!item.closed});
    }
    change(box,'Bloquear 24 h','/block',{owner:item.owner,seconds:86400});
    change(box,'Bloquear permanentemente','/block',()=>{if(!confirm('¿Bloquear esta sesión?'))throw Error('Bloqueo cancelado.');return {owner:item.owner,seconds:0,permanent:true};});
    change(box,'Desbloquear','/block',{owner:item.owner,seconds:0});
  }
}
async function load(){
  const data=await api();
  login.hidden=true;panel.hidden=false;panel.replaceChildren();
  make(panel,'p',key?'Acceso mediante clave privada.':'Sesión de administrador activa.');
  const overview=group(panel,'Ally Lab Control Center');overview.open=true;
  const summary=make(overview,'div');summary.className='analytics-cards';
  for(const [label,n] of [['Denuncias abiertas en la lista',data.reports.filter(r=>!r.closed).length],['Publicaciones pendientes en la lista',data.posts.filter(r=>r.status==='pending').length],['Comentarios pendientes en la lista',data.comments.filter(r=>r.status==='pending').length]]){const box=make(summary,'article');box.className='side-panel analytics-card';make(box,'h3',label);make(box,'strong',String(n));}
  make(overview,'p','Indicadores de la lista de moderación cargada, no totales históricos.');
  const links=make(overview,'div');links.className='actions';
  for(const [label,href] of [['Cloudflare · despliegues y consumo','https://dash.cloudflare.com/'],['GitHub · Ally Lab','https://github.com/Brunoo1998/Ally-Lab'],['GitHub · Ally Community','https://github.com/Brunoo1998/ally-community'],['Search Console','https://search.google.com/search-console/']]){const a=make(links,'a',label);a.href=href;a.className='ui-button';a.rel='noopener noreferrer';}
  make(overview,'p','Los servicios externos requieren su propia sesión. No se exponen claves ni datos de visitantes.');
  const analytics=group(panel,'Ally Analytics · Visitas privadas');
  analytics.open=true;analytics.className='ally-analytics';
  make(analytics,'p','Entradas aproximadas por sesión de pestaña. Sin identificadores, cookies de seguimiento ni IP almacenada. Horario: España peninsular.');
  const analyticsContent=make(analytics,'div');
  async function loadAnalytics(){
    const data=await api('/analytics');
    analyticsContent.replaceChildren();
    const totals=Object.fromEntries(data.totals.map(row=>[row.site,row]));
    const number=n=>Number(n||0).toLocaleString('es-ES');
    const cards=make(analyticsContent,'div');cards.className='analytics-cards';
    for(const [site,label] of [['lab','Ally Lab'],['community','Ally Community']]){
      const box=make(cards,'article');box.className='side-panel analytics-card';
      make(box,'h3',label);make(box,'strong',number(totals[site]?.today));make(box,'p','Visitas hoy');
      for(const [k,l] of [['yesterday','Ayer'],['week','Esta semana'],['month','Este mes'],['total','Total histórico']])make(box,'p',l+': '+number(totals[site]?.[k]));
    }
    make(analyticsContent,'p','Total combinado: '+number((totals.lab?.total||0)+(totals.community?.total||0)));
    const history=group(analyticsContent,'Historial diario · últimos 30 días');
    const table=make(history,'table');table.className='analytics-table';
    const head=make(make(table,'thead'),'tr');for(const label of ['Fecha','Ally Lab','Ally Community'])make(head,'th',label);
    const body=make(table,'tbody'), rows=new Map(data.daily.map(r=>[r.day+'|'+r.site,r.visits]));
    const days=Array.from({length:14},(_,i)=>{const d=new Date(data.today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-13+i);return d.toISOString().slice(0,10)});
    const max=Math.max(1,...days.flatMap(day=>['lab','community'].map(site=>Number(rows.get(day+'|'+site)||0))));
    const graph=make(analyticsContent,'section');graph.className='analytics-card side-panel';make(graph,'h3','Evolución de visitas · últimos 14 días');
    make(graph,'p','Ally Lab / Ally Community');
    for(const day of days){const line=make(graph,'div');line.className='analytics-day';make(line,'span',day.slice(8)+'/'+day.slice(5,7));for(const [site,label] of [['lab','Ally Lab'],['community','Ally Community']]){const count=Number(rows.get(day+'|'+site)||0);const meter=make(line,'progress');meter.max=max;meter.value=count;meter.className='analytics-meter '+site;meter.setAttribute('aria-label',label+' '+day+': '+count+' visitas');make(line,'span',number(count));}}
    analyticsContent.insertBefore(graph,history);
    for(let i=0;i<30;i++){
      const d=new Date(data.today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-i);const day=d.toISOString().slice(0,10);
      const row=make(body,'tr');make(row,'td',day.split('-').reverse().join('/'));make(row,'td',number(rows.get(day+'|lab')));make(row,'td',number(rows.get(day+'|community')));
    }
  }
  button(analytics,'Actualizar visitas',loadAnalytics);
  try{await loadAnalytics();}catch{make(analyticsContent,'p','Estadísticas temporalmente no disponibles.');}
  const settings=data.settings[0];
  const readonly=input(panel,'Solo lectura',settings.readonly,'checkbox');
  const stop=input(panel,'Pausar publicaciones nuevas',settings.stop_posts,'checkbox');
  const review=input(panel,'Moderación previa',settings.review,'checkbox');
  change(panel,'Guardar ajustes','/settings',()=>({readonly:readonly.checked,stop_posts:stop.checked,review:review.checked}));
  const ally=group(panel,'Participación de Ally IA');
  make(ally,'p','Ally es un participante virtual identificado. Puedes pausar sus respuestas sin borrar su historial.');
  const enabled=input(ally,'Permitir respuestas de Ally',data.ally_bot_settings?.[0]?.enabled,'checkbox');
  change(ally,'Guardar participación de Ally','/ally-bot',()=>({enabled:enabled.checked}));
  const categories=group(panel,'Categorías');
  for(const item of [...data.categories,{}]){
    const box=make(categories,'article');box.className='comment';
    const name=input(box,'Nombre',item.name),position=input(box,'Orden',item.position,'number'),hidden=input(box,'Oculta',item.hidden,'checkbox');
    change(box,item.id?'Guardar categoría':'Crear categoría','/category',()=>({id:item.id,name:name.value,position:position.value,hidden:hidden.checked}));
    if(item.id)change(box,'Eliminar categoría vacía','/category',{id:item.id,delete:true});
  }
  const avatars=group(panel,'Avatares personalizados');
  avatars.className='avatar-moderation';
  const name=input(avatars,'Buscar por nombre exacto','');
  const results=make(avatars,'div');
  async function loadAvatars(){
    const data=await api('/avatars?username='+encodeURIComponent(name.value.trim()));results.replaceChildren();
    if(!data.rows.length)make(results,'p','No hay avatares.');
    for(const row of data.rows){
      const box=make(results,'article');make(box,'p','@'+row.username+' · '+row.status);
      button(box,'Ver foto',async()=>{
        const response=await fetch('/api/admin/avatar-photo?username='+encodeURIComponent(row.username),{headers:authHeaders()});
        if(!response.ok)throw Error('Avatar no disponible.');
        const url=URL.createObjectURL(await response.blob()),img=make(box,'img');img.className='member-custom-avatar';img.alt='Avatar de '+row.username;img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
      });
      for(const [label,status] of [['Publicar','public'],['Ocultar','hidden'],['Eliminar','deleted']])button(box,label,async()=>{if(status==='deleted'&&!confirm('¿Eliminar este avatar?'))return;await api('/avatar',{username:row.username,status});await loadAvatars();});
    }
  }
  button(avatars,'Consultar avatares',loadAvatars);
  const reports=group(panel,'Denuncias');
  for(const report of data.reports){
    make(reports,'p',report.kind+' #'+report.target+' · '+report.reason+' · '+report.details);
    if(!report.closed)change(reports,'Cerrar denuncia #'+report.id,'/report',{id:report.id});
  }
  list(group(panel,'Publicaciones'),data.posts,'post');
  list(group(panel,'Comentarios'),data.comments,'comment');
  const audit=group(panel,'Historial de moderación');
  for(const row of data.audit)make(audit,'p',new Date(row.created*1000).toLocaleString('es-ES')+' · '+row.action+' · '+row.target);
  const stats=group(panel,'Estadísticas');
  button(stats,'Consultar',async()=>{
    const result=await fetch('/api/stats');if(!result.ok)throw Error('Estadísticas no disponibles.');
    const {totals}=await result.json();stats.querySelector('.analytics-cards')?.remove();const cards=make(stats,'div');cards.className='analytics-cards';for(const [k,label] of [['posts','Publicaciones'],['comments','Comentarios'],['uniqueViews','Visitas únicas aproximadas a publicaciones'],['configurations','Configuraciones aportadas'],['recentDebates','Debates últimos 7 días']]){const card=make(cards,'article');card.className='side-panel analytics-card';make(card,'h3',label);make(card,'strong',Number(totals?.[k]||0).toLocaleString('es-ES'));}
  });
  const exportBox=group(panel,'Exportar información');
  for(const table of ['posts','comments','categories','reports','audit','settings','sessions','votes','notices']){
    button(exportBox,table,async()=>{
      const rows=[];let after=0;
      for(;;){
        const result=await api('/export?table='+table+'&after='+after);
        rows.push(...result.rows);
        if(result.rows.length<200)break;
        after=result.rows.at(-1).cursor;
      }
      const url=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download=table+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
  }
}
login.onsubmit=event=>{
  event.preventDefault();
  key=login.elements.key.value;
  login.reset();
  void attempt(load);
};
// Revalidate the authenticated session on every panel visit; never store the key.
void (async()=>{
  status.textContent='Comprobando sesión de administrador…';
  try{await load();status.textContent='';}
  catch(error){login.hidden=false;status.textContent=error.status===401?'Accede a tu perfil de administrador en el foro o usa la clave de emergencia.':error.message;}
})();
window.addEventListener('pageshow',event=>{if(event.persisted){key=undefined;panel.hidden=true;panel.replaceChildren();void attempt(load);}});
