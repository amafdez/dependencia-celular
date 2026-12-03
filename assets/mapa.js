/* Mapa interactivo del proyecto. Datos en window.MAPA (data/mapa.json), enlaces relativos a window.RAIZ_MAPA.
   Adaptado del mapa de la página BASE. */
(function(){
'use strict';
var M=window.MAPA,R=window.RAIZ_MAPA||'./';if(!M)return;
var N=M.N,MAIN=M.MAIN,E=M.E,GEN=M.GEN;
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
function wrap(s,n){var w=s.split(' '),L=[],c='';w.forEach(function(x){if((c+' '+x).trim().length>n&&c){L.push(c);c=x}else c=(c+' '+x).trim()});if(c)L.push(c);return L}
var P={c2:[470,345],c3:[1030,345],c4:[1030,705],c1:[470,705]};
var OUT={c2:225,c3:315,c4:45,c1:135};
var STY={c:['#2b4052','#2b4052','#fff'],k:['#d2dae2','#d2dae2','#2b4052'],a:['#fff','#5d7b96','#2b4052'],g:['#fff','#2b4052','#2b4052'],u:['#f6eaf2','#7d075c','#2b4052'],v:['#7d075c','#7d075c','#fff']};
var byId={};N.forEach(function(n){byId[n.id]=n});
function layout(){
  N.forEach(function(n){if(n.t==='c'){n.x=P[n.id][0];n.y=P[n.id][1];n.fix=1}});
  ['c1','c2','c3','c4'].forEach(function(g){
    var ks=N.filter(function(n){return n.g===g&&n.t==='k'}),as=N.filter(function(n){return n.g===g&&n.t==='a'});
    var place=function(arr,r,span){arr.forEach(function(n,i){var a=(OUT[g]-span/2+span*(arr.length>1?i/(arr.length-1):.5))*Math.PI/180;n.x=P[g][0]+r*Math.cos(a);n.y=P[g][1]+r*Math.sin(a)})};
    place(ks,190,175);place(as,320,125);
  });
  var FX={g1:[600,525],g2:[900,525],v:[750,525],u:[750,105],x:[750,940]};Object.keys(FX).forEach(function(k){byId[k].x=FX[k][0];byId[k].y=FX[k][1];byId[k].fix=1});
  N.forEach(function(n){var big=n.t==='c'||n.t==='v';var L=wrap(n.l,big?14:(n.t==='u'?26:18));n.L=L;n.w=Math.max.apply(null,L.map(function(l){return l.length}))*(big?8.6:7)+(n.t==='v'?64:28);n.h=L.length*(big?19:16)+(n.t==='v'?40:(big?22:14))});
  for(var it=0;it<500;it++){var moved=0;for(var i=0;i<N.length;i++)for(var j=i+1;j<N.length;j++){var a=N[i],b=N[j];
    var ox=(a.w+b.w)/2+10-Math.abs(a.x-b.x),oy=(a.h+b.h)/2+8-Math.abs(a.y-b.y);
    if(ox>0&&oy>0){moved=1;var fa=a.fix?0:(b.fix?1:.5),fb=b.fix?0:(a.fix?1:.5);
      if(oy<ox){var s=a.y<=b.y?-1:1;a.y+=s*oy*fa;b.y-=s*oy*fb}else{var s2=a.x<=b.x?-1:1;a.x+=s2*ox*fa;b.x-=s2*ox*fb}}}
    N.forEach(function(n){if(!n.fix){n.x=Math.max(n.w/2+6,Math.min(1500-n.w/2-6,n.x));n.y=Math.max(n.h/2+6,Math.min(1040-n.h/2-6,n.y))}});if(!moved)break}
}
function nodeSvg(n,dim){var s=STY[n.t],big=n.t==='c'||n.t==='v',lh=big?19:16,fs=n.t==='v'?20:(big?16:13);
  return '<g class="node'+(dim?' dim':'')+'" data-id="'+n.id+'" tabindex="0" role="button" aria-pressed="'+(sel===n.id)+'" aria-label="'+esc(n.l)+'"><rect x="'+(n.x-n.w/2)+'" y="'+(n.y-n.h/2)+'" width="'+n.w+'" height="'+n.h+'" rx="'+(big?(n.t==='v'?999:20):Math.min(n.h/2,16))+'" fill="'+s[0]+'" stroke="'+(sel===n.id?'#7d075c':s[1])+'" stroke-width="'+(sel===n.id?3:(n.t==='g'||n.t==='u'?2:1.5))+'"/>'+
  n.L.map(function(l,i){return '<text x="'+n.x+'" y="'+(n.y-(n.L.length-1)*lh/2+i*lh+fs*.36)+'" text-anchor="middle" font-size="'+fs+'" font-weight="'+(n.t==='a'?400:700)+'" fill="'+s[2]+'">'+esc(l)+'</text>'}).join('')+'</g>'}
var sel=null,hide={k:false,a:false,u:false};
function neigh(id){var s=new Set([id]);E.concat(MAIN,[GEN]).forEach(function(e){if(e[0]===id)s.add(e[1]);if(e[1]===id)s.add(e[0])});
  N.forEach(function(n){if(n.g===id)s.add(n.id);if(n.id===id&&n.g)s.add(n.g)});return s}
function draw(){
  var vis=function(n){return !hide[n.t]||n.t==='c'};var ns=sel?neigh(sel):null;
  var h='<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#2b4052"/></marker></defs>';
  var st=function(a,b){var on=sel&&(sel===a.id||sel===b.id);return (on?'hi':'')+(sel&&!on?' dim':'')};
  var line=function(a,b,cls){return '<line class="edge '+cls+'" x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"/>'};
  var tag=function(x,y,txt,col){var w=txt.length*6.6+18;return '<rect x="'+(x-w/2)+'" y="'+(y-11)+'" width="'+w+'" height="22" rx="11" fill="#fff" stroke="'+col+'"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-size="12" font-weight="700" fill="'+col+'">'+txt+'</text>'};
  N.forEach(function(n){if(n.g&&vis(n))h+=line(byId[n.g],n,st(byId[n.g],n))});
  E.forEach(function(e){var a=byId[e[0]],b=byId[e[1]];if(!vis(a)||!vis(b))return;
    var k=[a.t,b.t];var cls=k.indexOf('u')>=0?'ux':(k.indexOf('v')>=0?'vac':(k.indexOf('g')>=0?'gen':''));
    h+=line(a,b,cls+' '+st(a,b));if(e[2]){var on=!sel||sel===a.id||sel===b.id;h+='<g class="'+(on?'':'dim')+'">'+tag((a.x+b.x)/2,a.y+(b.y-a.y)*.22,e[2],'#7d075c')+'</g>'}});
  (function(){var a=byId[GEN[0]],b=byId[GEN[1]];var on=!sel||sel===a.id||sel===b.id;
    h+='<path class="edge gen '+st(a,b)+'" d="M'+a.x+' '+(a.y-a.h/2)+' Q750 300 '+b.x+' '+(b.y-b.h/2)+'"/><g class="'+(on?'':'dim')+'">'+tag(750,412,GEN[2],'#2b4052')+'</g>'})();
  // Los cuatro constructos van sobre un anillo centrado en El vacío: las relaciones entre vecinos siguen el anillo.
  var CX=750,CY=525;
  var fuera=function(n,x,y){return Math.abs(x-n.x)>n.w/2+10||Math.abs(y-n.y)>n.h/2+10};
  MAIN.forEach(function(e){var a=byId[e[0]],b=byId[e[1]];var dx=b.x-a.x,dy=b.y-a.y;var on=sel&&(sel===a.id||sel===b.id);var dim=sel&&!on?'dim':'';
    var diag=Math.abs(dx)>10&&Math.abs(dy)>10;
    if(!diag){
      var R=Math.hypot(a.x-CX,a.y-CY),t0=Math.atan2(a.y-CY,a.x-CX),t1=Math.atan2(b.y-CY,b.x-CX),d=t1-t0;
      while(d>Math.PI)d-=2*Math.PI;while(d<=-Math.PI)d+=2*Math.PI;var sg=d>0?1:-1,st=Math.PI/720;
      var s0=t0,s1=t1;while(!fuera(a,CX+R*Math.cos(s0),CY+R*Math.sin(s0)))s0+=sg*st;while(!fuera(b,CX+R*Math.cos(s1),CY+R*Math.sin(s1)))s1-=sg*st;
      var P0=[CX+R*Math.cos(s0),CY+R*Math.sin(s0)],P1=[CX+R*Math.cos(s1),CY+R*Math.sin(s1)],m=(s0+s1)/2;
      h+='<path class="edge main '+dim+'" d="M'+P0[0].toFixed(1)+' '+P0[1].toFixed(1)+' A'+R.toFixed(1)+' '+R.toFixed(1)+' 0 0 '+(sg>0?1:0)+' '+P1[0].toFixed(1)+' '+P1[1].toFixed(1)+'" marker-end="url(#ah)"/>';
      h+='<g class="'+dim+'">'+tag(CX+R*Math.cos(m),CY+R*Math.sin(m),e[2],'#2b4052')+'</g>';return}
    var len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
    var t=function(n){return Math.min(Math.abs((n.w/2+6)/(ux||1e-6)),Math.abs((n.h/2+6)/(uy||1e-6)))};
    var x1=a.x+ux*t(a),y1=a.y+uy*t(a),x2=b.x-ux*t(b),y2=b.y-uy*t(b);
    h+='<line class="edge main '+dim+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" marker-end="url(#ah)"/>';
    h+='<g class="'+dim+'">'+tag(x1+(x2-x1)*.2,y1+(y2-y1)*.2,e[2],'#2b4052')+'</g>'});
  N.forEach(function(n){if(vis(n))h+=nodeSvg(n,ns&&!ns.has(n.id))});
  svg.innerHTML=h;
}
var T={c:'Constructo',k:'Concepto',a:'Fuente',g:'Concepto general',u:'Usuaria y contexto',v:'Oportunidad de diseño'};
var G={c:'Constructos',k:'Conceptos',a:'Fuentes',g:'Conceptos generales',u:'Usuaria y contexto',v:'Oportunidad de diseño'};
function detalle(){
  if(!sel){det.innerHTML='<p class="label">Vista previa</p><p>Selecciona un nodo para ver qué es. El mapa marca con qué se conecta.</p>';return}
  var n=byId[sel];
  det.innerHTML='<p class="label">'+T[n.t]+(n.g?' · '+esc(byId[n.g].l):'')+'</p><h3>'+esc(n.l)+'</h3>'+(n.d?'<p>'+n.d+'</p>':'')+(n.href?'<a class="ver-mas" href="'+R+n.href+'">Ver más</a>':'');
}
function pick(id){sel=(sel===id)?null:id;draw();detalle();var g=svg.querySelector('[data-id="'+id+'"]');if(g)g.focus()}
var svg=document.getElementById('gmap'),det=document.getElementById('detail'),fil=document.getElementById('filters');
layout();
var ini=new URLSearchParams(location.search).get('nodo');if(ini&&byId[ini])sel=ini;
draw();detalle();
svg.addEventListener('click',function(e){var g=e.target.closest('.node');if(g)pick(g.getAttribute('data-id'))});
svg.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){var g=e.target.closest('.node');if(g){e.preventDefault();pick(g.getAttribute('data-id'))}}});
det.addEventListener('click',function(e){var b=e.target.closest('[data-go]');if(b){sel=b.getAttribute('data-go');draw();detalle();det.focus()}});
fil.addEventListener('click',function(e){var b=e.target.closest('.fbtn');if(!b)return;if(b.id==='reset'){sel=null}else{var t=b.getAttribute('data-t');hide[t]=!hide[t];b.setAttribute('aria-pressed',String(!hide[t]));if(sel&&byId[sel].t===t&&hide[t])sel=null}draw();detalle()});
})();
