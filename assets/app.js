/* Dependencia celular: comportamiento compartido (menú, buscador, tabla de contenidos, filtros). Sin dependencias. */
(function(){
'use strict';
var RAIZ=document.documentElement.getAttribute('data-raiz')||'./';
function guardar(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function leer(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function norm(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}

/* ---------- Menú lateral: grupos desplegables que recuerdan su estado ---------- */
var abiertos=leer('dc-grupos',{});
document.querySelectorAll('.nav .grupo-btn').forEach(function(b){
  var id=b.getAttribute('aria-controls'),lista=document.getElementById(id);
  var activo=b.classList.contains('activo');
  var abrir=activo||abiertos[id]===true;
  b.setAttribute('aria-expanded',abrir?'true':'false');lista.hidden=!abrir;
  b.addEventListener('click',function(){
    var ex=b.getAttribute('aria-expanded')==='true';
    b.setAttribute('aria-expanded',ex?'false':'true');lista.hidden=ex;
    abiertos[id]=!ex;guardar('dc-grupos',abiertos);
  });
});

/* ---------- Menú en móvil (cajón) ---------- */
var side=document.getElementById('menu-lateral'),bm=document.getElementById('btn-menu');
function cerrarMenu(foco){side.classList.remove('abierta');bm.setAttribute('aria-expanded','false');if(foco)bm.focus()}
if(bm){
  bm.addEventListener('click',function(e){
    e.stopPropagation();
    var ab=side.classList.toggle('abierta');bm.setAttribute('aria-expanded',ab?'true':'false');
    if(ab){var a=side.querySelector('a[aria-current],a,button');if(a)a.focus()}
  });
  document.addEventListener('click',function(e){if(side.classList.contains('abierta')&&!side.contains(e.target))cerrarMenu(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&side.classList.contains('abierta'))cerrarMenu(true)});
}

/* ---------- Migas: sección que se está leyendo ---------- */
var menuSec=document.querySelector('.migas-seccion details');
if(menuSec){
  var actualEl=document.getElementById('seccion-actual');
  var links=[].slice.call(menuSec.querySelectorAll('a'));
  var secs=links.map(function(a){return document.getElementById(decodeURIComponent(a.hash.slice(1)))}).filter(Boolean);
  links.forEach(function(a){a.addEventListener('click',function(){menuSec.open=false})});
  document.addEventListener('click',function(e){if(menuSec.open&&!menuSec.contains(e.target))menuSec.open=false});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menuSec.open){menuSec.open=false;menuSec.querySelector('summary').focus()}});
  function marcar(){
    var actual=secs[0];
    for(var i=0;i<secs.length;i++){if(secs[i].getBoundingClientRect().top<160)actual=secs[i]}
    actualEl.textContent=actual.textContent;
    links.forEach(function(a){var on=a.hash.slice(1)===actual.id;if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  }
  var pend=false;window.addEventListener('scroll',function(){if(!pend){pend=true;requestAnimationFrame(function(){pend=false;marcar()})}},{passive:true});
  marcar();
}

/* ---------- Enlaces a PDF locales: solo tienen sentido en tu computador ---------- */
if(/github\.io$/.test(location.hostname)){document.querySelectorAll('a.pdf-local').forEach(function(a){a.remove()})}

/* ---------- Citas largas: ver completa ---------- */
document.querySelectorAll('.cita.larga').forEach(function(c){
  var b=document.createElement('button');b.type='button';b.className='btn-mas';b.textContent='Ver cita completa';
  b.setAttribute('aria-expanded','false');
  b.addEventListener('click',function(){var ab=c.classList.toggle('abierta');b.textContent=ab?'Ver menos':'Ver cita completa';b.setAttribute('aria-expanded',ab?'true':'false')});
  c.querySelector('blockquote').after(b);
  if(location.hash==='#'+c.id){c.classList.add('abierta');b.textContent='Ver menos';b.setAttribute('aria-expanded','true')}
});

/* ---------- Filtros de listados (fuentes y citas) ---------- */
/* En pantallas chicas los filtros parten plegados, salvo que la URL ya traiga alguno */
var caja=document.querySelector('.filtros-caja');
if(caja&&window.matchMedia('(max-width:899px)').matches&&!location.search)caja.open=false;
var lista=document.querySelector('[data-filtrable]');
if(lista){
  var items=[].slice.call(lista.querySelectorAll('[data-item]'));
  var estado={},q='';
  var params=new URLSearchParams(location.search);
  var grupos=[].slice.call(document.querySelectorAll('.filtros [data-filtro]'));
  grupos.forEach(function(g){
    var k=g.getAttribute('data-filtro');estado[k]=params.get(k)||'';
    g.querySelectorAll('.fbtn').forEach(function(b){
      b.setAttribute('aria-pressed',b.getAttribute('data-valor')===estado[k]?'true':'false');
      b.addEventListener('click',function(){estado[k]=b.getAttribute('data-valor');g.querySelectorAll('.fbtn').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});aplicar(true)});
    });
  });
  var sel=document.querySelector('.filtros select[data-filtro-sel]');
  if(sel){var ks=sel.getAttribute('data-filtro-sel');estado[ks]=params.get(ks)||'';sel.value=estado[ks];sel.addEventListener('change',function(){estado[ks]=sel.value;aplicar(true)})}
  var inp=document.querySelector('.filtros input[type="search"]');
  if(inp){q=params.get('q')||'';inp.value=q;inp.addEventListener('input',function(){q=inp.value;aplicar(true)})}
  var contador=document.getElementById('contador');
  items.forEach(function(it){it._txt=norm(it.textContent)});
  function aplicar(url){
    var n=0,terms=norm(q).split(/\s+/).filter(Boolean);
    items.forEach(function(it){
      var ok=true;
      Object.keys(estado).forEach(function(k){
        var v=estado[k];if(!v||!ok)return;
        if(k==='rol'){var c=estado.constructo;var roles=it.getAttribute('data-roles')||'';ok=c?roles.indexOf(c+':'+v)>=0:roles.indexOf(':'+v)>=0;return}
        var d=(it.getAttribute('data-'+k)||'').split(' ');ok=d.indexOf(v)>=0;
      });
      if(ok&&terms.length)ok=terms.every(function(t){return it._txt.indexOf(t)>=0});
      it.hidden=!ok;if(ok)n++;
    });
    if(contador)contador.textContent=n===1?'1 resultado':n+' resultados';
    var vac=document.getElementById('sin-resultados');if(vac)vac.hidden=n>0;
    if(url){var p=new URLSearchParams();Object.keys(estado).forEach(function(k){if(estado[k])p.set(k,estado[k])});if(q)p.set('q',q);history.replaceState(null,'',location.pathname+(p.toString()?'?'+p:'')+location.hash)}
  }
  var limpiar=document.getElementById('limpiar');
  if(limpiar)limpiar.addEventListener('click',function(){Object.keys(estado).forEach(function(k){estado[k]=''});q='';if(inp)inp.value='';if(sel)sel.value='';grupos.forEach(function(g){g.querySelectorAll('.fbtn').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-valor')===''?'true':'false')})});aplicar(true)});
  aplicar(false);
}

/* ---------- Buscador global (Ctrl/Cmd+K) ---------- */
if(/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent)){document.querySelectorAll('kbd').forEach(function(k){if(k.textContent==='Ctrl K')k.textContent='\u2318 K'})}
var dlg=document.getElementById('buscador'),entrada=document.getElementById('buscar-input'),res=document.getElementById('buscar-res'),btnB=document.getElementById('btn-buscar');
var INDICE=null,cargando=false,sel_i=-1,visibles=[];
var TIPOS={pagina:'Páginas',fuente:'Fuentes',cita:'Citas',concepto:'Conceptos'};
function cargar(cb){
  if(INDICE)return cb();if(cargando)return;cargando=true;
  var s=document.createElement('script');s.src=RAIZ+'assets/indice-busqueda.js';
  s.onload=function(){INDICE=(window.INDICE_BUSQUEDA||[]).map(function(e){e._t=norm(e.titulo);e._x=norm(e.texto);return e});cb()};
  s.onerror=function(){res.innerHTML='<li class="info">No se pudo cargar el índice de búsqueda.</li>'};
  document.head.appendChild(s);
}
function abrir(){if(!dlg)return;if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');entrada.focus();entrada.select();cargar(buscar)}
function cerrar(){if(dlg.open){if(dlg.close)dlg.close();else dlg.removeAttribute('open')}}
function resaltar(txt,terms){var h=esc(txt);terms.forEach(function(t){if(t.length<3)return;var re=new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');h=h.replace(re,'<mark>$1</mark>')});return h}
function extracto(e,terms){
  var x=e._x,i=-1;terms.forEach(function(t){var k=x.indexOf(t);if(k>=0&&(i<0||k<i))i=k});
  var a=Math.max(0,i-60),s=e.texto.slice(a,a+180);return (a>0?'… ':'')+s+(a+180<e.texto.length?' …':'');
}
function buscar(){
  if(!INDICE)return;
  var terms=norm(entrada.value).split(/\s+/).filter(Boolean);
  if(!terms.length){res.innerHTML='<li class="info">Escribe un concepto, autor, año o frase. Busca en páginas, fuentes y citas.</li>';visibles=[];sel_i=-1;entrada.removeAttribute('aria-activedescendant');return}
  var out=[];
  INDICE.forEach(function(e){
    var ok=terms.every(function(t){return e._t.indexOf(t)>=0||e._x.indexOf(t)>=0});if(!ok)return;
    var p=0;terms.forEach(function(t){if(e._t.indexOf(t)>=0)p+=10;if(e._t.indexOf(t)===0)p+=5});
    var fr=norm(entrada.value).trim();if(terms.length>1&&(e._x.indexOf(fr)>=0||e._t.indexOf(fr)>=0))p+=20;
    p+=({pagina:3,concepto:3,fuente:2,cita:0})[e.tipo]||0;out.push([p,e]);
  });
  out.sort(function(a,b){return b[0]-a[0]});
  var porTipo={};out.forEach(function(o){(porTipo[o[1].tipo]=porTipo[o[1].tipo]||[]).push(o[1])});
  var h='',n=0;visibles=[];
  ['pagina','concepto','fuente','cita'].forEach(function(t){
    var arr=(porTipo[t]||[]).slice(0,t==='cita'?20:8);if(!arr.length)return;
    h+='<li role="presentation" class="grupo-res" id="g-'+t+'">'+TIPOS[t]+' ('+(porTipo[t].length)+')</li>';
    arr.forEach(function(e){var id='r-'+(n++);visibles.push(e);
      h+='<li class="res" role="option" id="'+id+'" aria-selected="false"><a href="'+RAIZ+e.url+'" tabindex="-1"><span class="tit">'+resaltar(e.titulo,terms)+'</span><span class="ext">'+(e.ctx?esc(e.ctx)+' · ':'')+resaltar(extracto(e,terms),terms)+'</span></a></li>'});
  });
  res.innerHTML=h||'<li class="info">Sin resultados para «'+esc(entrada.value)+'». Prueba con menos palabras o sin tildes.</li>';
  document.getElementById('buscar-estado').textContent=out.length?out.length+' resultados':'Sin resultados';
  sel_i=visibles.length?0:-1;marcar();
}
function marcar(){
  var ops=res.querySelectorAll('[role="option"]');
  ops.forEach(function(o,i){o.setAttribute('aria-selected',i===sel_i?'true':'false')});
  if(sel_i>=0){entrada.setAttribute('aria-activedescendant',ops[sel_i].id);ops[sel_i].scrollIntoView({block:'nearest'})}else entrada.removeAttribute('aria-activedescendant');
}
if(dlg){
  btnB.addEventListener('click',abrir);
  document.addEventListener('keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();dlg.open?cerrar():abrir()}
    else if(e.key==='/'&&!dlg.open&&!/input|textarea|select/i.test(document.activeElement.tagName)){e.preventDefault();abrir()}
  });
  entrada.addEventListener('input',buscar);
  entrada.addEventListener('keydown',function(e){
    var n=visibles.length;
    if(e.key==='ArrowDown'&&n){e.preventDefault();sel_i=(sel_i+1)%n;marcar()}
    else if(e.key==='ArrowUp'&&n){e.preventDefault();sel_i=(sel_i-1+n)%n;marcar()}
    else if(e.key==='Enter'&&sel_i>=0){e.preventDefault();location.href=RAIZ+visibles[sel_i].url;cerrar()}
  });
  dlg.addEventListener('click',function(e){if(e.target===dlg)cerrar()});
  document.getElementById('buscar-cerrar').addEventListener('click',cerrar);
  res.addEventListener('click',function(e){if(e.target.closest('a'))cerrar()});
}

/* ---------- Notas rápidas de Pendientes (solo en este navegador) ---------- */
(function(){
  var ta=document.getElementById('notas-txt');if(!ta)return;
  var est=document.getElementById('notas-estado'),K='dc-notas',t;
  try{ta.value=localStorage.getItem(K)||''}catch(e){if(est)est.textContent='Este navegador no permite guardar notas.'}
  ta.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){try{localStorage.setItem(K,ta.value);if(est)est.textContent='Guardado en este navegador.'}catch(e){if(est)est.textContent='No se pudo guardar.'}},400)});
})();
})();

// Palabras clave: una sola etiqueta abierta a la vez; Esc o clic afuera la cierra.
(function(){
  var tags=[].slice.call(document.querySelectorAll('details.tag'));
  if(!tags.length)return;
  tags.forEach(function(t){t.addEventListener('toggle',function(){if(t.open)tags.forEach(function(o){if(o!==t)o.open=false})})});
  document.addEventListener('click',function(e){if(!e.target.closest('details.tag'))tags.forEach(function(o){o.open=false})});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')tags.forEach(function(o){if(o.open){o.open=false;o.querySelector('summary').focus()}})});
})();

// Si la dirección apunta a un desplegable (por ejemplo #argumento-2), se abre.
(function(){
  function abrir(){var id=location.hash.slice(1);if(!id)return;var el=document.getElementById(decodeURIComponent(id));if(el&&el.tagName==='DETAILS'){el.open=true;el.scrollIntoView()}}
  abrir();window.addEventListener('hashchange',abrir);
})();

// Hallazgos: al abrir una tarjeta, se trae a la vista (las demás se reordenan alrededor).
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.classList.contains('hallazgo') || !d.open) return;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => d.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }));
}, true);
