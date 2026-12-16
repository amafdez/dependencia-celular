// Láminas de datos: gráfico grande que se abre con "Ver más" (qué significa y fuente).
// Aprobadas por Ama en la página de revisión, 14 dic 2026. Se dibujan al construir el sitio.
'use strict';
const OUT = {};

(function(){
var A='#7d075c',AM='#a8719f',INK='#2b4052',G='#c3ccd6',GT='#8a9fb2';
function rnd(seed){return function(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}}
function svg(id,w,h,inner,label){OUT[id]='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'">'+inner+'</svg>'}
function mancha(cx,cy,r,fill,seed,extra){var R=rnd(seed),pts=[],n=9;
  for(var i=0;i<n;i++){var a=i/n*Math.PI*2,k=r*(0.9+R()*0.2);pts.push([cx+k*Math.cos(a),cy+k*Math.sin(a)])}
  var o='';for(var j=0;j<n;j++){var p0=pts[(j-1+n)%n],p1=pts[j],p2=pts[(j+1)%n],p3=pts[(j+2)%n];
    if(!j)o='M'+p1[0].toFixed(1)+' '+p1[1].toFixed(1);
    o+='C'+(p1[0]+(p2[0]-p0[0])/6).toFixed(1)+' '+(p1[1]+(p2[1]-p0[1])/6).toFixed(1)+' '+(p2[0]-(p3[0]-p1[0])/6).toFixed(1)+' '+(p2[1]-(p3[1]-p1[1])/6).toFixed(1)+' '+p2[0].toFixed(1)+' '+p2[1].toFixed(1)}
  return '<path d="'+o+'Z" fill="'+fill+'"'+(extra||'')+'/>'}
function t(x,y,txt,size,col,o){o=o||{};return '<text x="'+x+'" y="'+y+'" font-size="'+size+'"'+(o.b?' font-weight="700" letter-spacing="'+(-size*0.035).toFixed(1)+'"':'')+' fill="'+(col||INK)+'"'+(o.a?' text-anchor="'+o.a+'"':'')+'>'+txt+'</text>'}

// 1 · Una hora: 12 picos; la altura es la duración de cada vez (escala de raíz)
(function(){var W=760,H=380,y0=330,step=(W-80)/12,R=rnd(7),d='M20 '+y0,s='';
  var dur=[20,8,45,15,22,12,90,24,30,310,18,180],notif=4;
  var alto=function(v){return 14+10*Math.sqrt(v)};
  dur.forEach(function(v,i){var px=40+step*(i+0.3+R()*0.4),h=alto(v),n=i===notif;
    d+=' L'+(px-15).toFixed(1)+' '+y0+' Q'+(px-5).toFixed(1)+' '+(y0-h*0.3).toFixed(1)+' '+px.toFixed(1)+' '+(y0-h).toFixed(1)+' Q'+(px+5).toFixed(1)+' '+(y0-h*0.3).toFixed(1)+' '+(px+15).toFixed(1)+' '+y0;
    s+=mancha(px,y0-h-12,n?8:10,n?'#fff':A,30+i,n?' stroke="'+GT+'" stroke-width="3"':'');
    if(v===310)s+=t(px+18,y0-h-6,'5 min',16,INK,{b:1});
    if(v===8)s+=t(px,y0-h-32,'8 s',16,INK,{b:1,a:'middle'});
  });
  d+=' L'+(W-20)+' '+y0;
  var inner=t(10,104,'12',116,A,{b:1})+t(156,66,'veces toma el',22,INK)+t(156,94,'teléfono en una hora',22,INK)+
    '<path d="'+d+'" fill="none" stroke="'+INK+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+s+
    t(20,y0+30,'0 min',16)+t(W/2,y0+30,'la altura es cuánto dura cada vez',16,INK,{a:'middle'})+t(W-20,y0+30,'60 min',16,INK,{a:'end'});
  svg('v1',W,H,inner,'Doce veces en una hora: doce picos cuya altura es cuánto dura cada vez, desde 8 segundos hasta 5 minutos; once los inicia la persona y uno una notificación.')})();

// 2 · 10 teléfonos en la mano: 9 los toma ella, 1 lo llama un aviso
(function(){var W=760,H=340,inner=t(6,128,'9 de 10',120,A,{b:1})+t(10,170,'fueron por iniciativa propia',26,INK);
  inner+='<image href="__RAIZ__assets/img/g-manos.webp" x="0" y="190" width="760" height="148"/>';
  inner+=t(W-6,186,'1 fue por una notificación',16,INK,{a:'end'});
  svg('v2',W,H,inner,'Diez teléfonos en la mano: nueve los toma la persona por iniciativa propia y uno suena por una notificación.')})();

// 3 · Con y sin notificaciones: cada punto es una vez al día
(function(){var W=760,H=360,gap=11.5,cols=22,inner='',xa=176,xb=474;
  function bloque(x,y,n,col){var o='';for(var i=0;i<n;i++){var c=i%cols,r=Math.floor(i/cols);o+='<circle cx="'+(x+5+c*gap).toFixed(1)+'" cy="'+(y+5+r*gap).toFixed(1)+'" r="4.2" fill="'+col+'"/>'}return o}
  inner+=t(xa,30,'Con notificaciones',17,INK,{b:1})+t(xb,30,'Sin notificaciones',17,INK,{b:1});
  inner+='<line x1="'+(xb-22)+'" y1="14" x2="'+(xb-22)+'" y2="'+(H-10)+'" stroke="#d2dae2"/>';
  inner+=t(0,92,'Avisos',22,INK,{b:1})+t(0,118,'que recibe',18)+t(0,140,'al día',18);
  inner+=t(xa,96,'154',40,AM,{b:1})+bloque(xa,110,154,AM)+t(xb,96,'8',40,AM,{b:1})+bloque(xb,110,8,AM);
  inner+=t(0,262,'Veces que',22,INK,{b:1})+t(0,288,'revisa el',18)+t(0,310,'teléfono al día',18);
  inner+=t(xa,264,'86',40,A,{b:1})+bloque(xa,278,86,A)+t(xb,264,'84',40,A,{b:1})+bloque(xb,278,84,A);
  svg('v3',W,H,inner,'Con notificaciones: 154 avisos y 86 revisiones al día. Sin notificaciones: 8 avisos y 84 revisiones al día.')})();

// 4 · Ilustración de Ama sin hilos, con las cifras y su descripción debajo
(function(){var W=760,H=560,inner='';
  inner+='<image href="__RAIZ__assets/img/g-mujer.webp" x="352" y="20" width="196" height="299"/>';
  inner+='<image href="__RAIZ__assets/img/g-mano.webp" x="472" y="262" width="290" height="276"/>';
  inner+=t(400,160,'40 %',140,INK,{b:1,a:'end'})+t(350,200,'abre el teléfono para escribirle',22,INK,{a:'end'})+t(350,228,'a alguien y lo hace',22,INK,{a:'end'});
  inner+=t(590,420,'60 %',160,A,{b:1,a:'end'})+t(470,462,'abre el teléfono para escribirle',22,A,{a:'end'})+t(470,490,'a alguien y termina en redes',22,A,{a:'end'});
  svg('v4',W,H,inner,'40 % abre el teléfono para escribirle a alguien y lo hace; 60 % abre el teléfono para escribirle a alguien y termina en redes.')})();

// 5 · 152 personas: 94 ciruela (no pudieron), 58 blancas (sí), con el tercio marcado
(function(){var W=760,H=330,R=rnd(21),inner='',rows=8,gap=24,x0=286,y0=92,cols=19;
  for(var i=0;i<152;i++){var c=Math.floor(i/rows),r=i%rows,x=x0+c*gap+(R()-.5)*4,y=y0+r*gap+(R()-.5)*4,no=i<94;
    inner+=mancha(x,y,no?9:7.5,no?A:'#fff',200+i,no?'':' stroke="'+GT+'" stroke-width="2.5"')}
  var xs=x0+11.75*gap-6,xe=x0+18*gap+12;
  inner+='<path d="M'+xs+' 62 L'+xs+' 54 L'+xe+' 54 L'+xe+' 62" fill="none" stroke="'+INK+'" stroke-width="2"/>'+t((xs+xe)/2,40,'58 sí lo lograron: 1 de cada 3',17,INK,{b:1,a:'middle'});
  inner+=t(6,150,'94',130,A,{b:1})+t(10,196,'no pudieron',36,A,{b:1})+t(12,232,'de 152 personas que',19)+t(12,256,'intentaron usar menos',19)+t(12,280,'el teléfono',19);
  svg('v5',W,H,inner,'152 puntos: 94 ciruela de quienes no pudieron usar menos el teléfono y 58 blancos, cerca de un tercio, de quienes sí.')})();
})();

const HTML = {
 "g1": "<summary><div class=\"vis\" id=\"v1\"></div>\n<div class=\"titular\"><h2>Toma el teléfono 12 veces por hora</h2><span class=\"abrir\"><span></span></span></div></summary>\n<div class=\"lectura\">\n<div><h3>Qué significa</h3><p>Entre una vez y la siguiente pasan, en promedio, casi cinco minutos: en una hora toma el teléfono unas doce veces. La altura de cada pico es cuánto dura esa vez. La mayoría son vistazos de segundos (la mitad dura 23 s o menos) y unas pocas se alargan a varios minutos.</p><p>Sumado, es un minuto de cada cinco. Solo una de las doce la provoca una notificación (el pico vacío).</p></div>\n<div><h3>Fuente</h3><blockquote>“The time elapsed between smartphone interactions, which averaged at 290.5s […] participants engage with their phones for 10 min every hour in a ‘1 min every 5 min’ pattern” (Heitmayer &amp; Lahlou, 2021, p. 7).</blockquote>\n<p class=\"apa\">Heitmayer, M., &amp; Lahlou, S. (2021). Why are smartphones disruptive? An empirical study of smartphone use in real-life contexts. <i>Computers in Human Behavior, 116</i>, Artículo 106637. https://doi.org/10.1016/j.chb.2020.106637</p>\n<p class=\"muestra\">Muestra: 37 usuarios de 21 a 29 años, Londres. La hora dibujada es ilustrativa: usa el promedio (64 s) y la mediana (23 s) de duración que informa el estudio.</p></div>\n</div>",
 "g2": "<summary><div class=\"vis\" id=\"v2\"></div>\n<div class=\"titular\"><h2>9 de cada 10 veces lo tomó por iniciativa propia</h2><span class=\"abrir\"><span></span></span></div></summary>\n<div class=\"lectura\">\n<div><h3>Qué significa</h3><p>De cada diez veces que toma el teléfono, en nueve no hubo aviso, sonido ni vibración que la llamara: lo decidió ella, muchas veces sin darse cuenta. Solo una vez la llama una notificación.</p><p>El gatillo no está en el teléfono, sino en el hábito.</p></div>\n<div><h3>Fuente</h3><blockquote>“89% of interactions were user-initiated. Of the 11% of the interactions that were initiated by a notification, 59% were visual only” (Heitmayer &amp; Lahlou, 2021, p. 7).</blockquote>\n<p class=\"apa\">Heitmayer, M., &amp; Lahlou, S. (2021). Why are smartphones disruptive? An empirical study of smartphone use in real-life contexts. <i>Computers in Human Behavior, 116</i>, Artículo 106637. https://doi.org/10.1016/j.chb.2020.106637</p>\n<p class=\"muestra\">Muestra: 37 usuarios de 21 a 29 años, Londres. El 89 % está redondeado a 9 de 10.</p></div>\n</div>",
 "g3": "<summary><div class=\"vis\" id=\"v3\"></div>\n<div class=\"titular\"><h2>Apagó las notificaciones y siguió revisando igual</h2><span class=\"abrir\"><span></span></span></div></summary>\n<div class=\"lectura\">\n<div><h3>Qué significa</h3><p>Cada punto es una vez al día. Al apagar las notificaciones, los avisos que recibía cada persona cayeron de 154 a 8. Las veces que revisaba el teléfono casi no cambiaron: de 86 a 84, una diferencia que el estudio no considera significativa.</p><p>Revisar no depende del aviso: es un hábito, y silenciar el teléfono no basta.</p></div>\n<div><h3>Fuente</h3><blockquote>“The treatment group received 154.00 (SD = 143.28) notifications per day in the baseline week, which was reduced to 8.17 during the intervention” (Dekker et al., 2025, p. 173). “No significant effect of the intervention was found for phone checking frequency” (p. 174).</blockquote>\n<p class=\"apa\">Dekker, C. A., Baumgartner, S. E., Sumter, S. R., &amp; Ohme, J. (2025). Beyond the buzz: Investigating the effects of a notification-disabling intervention on smartphone behavior and digital well-being. <i>Media Psychology, 28</i>(1), 162–188. https://doi.org/10.1080/15213269.2024.2334025</p>\n<p class=\"muestra\">Muestra: 205 adultos de Países Bajos, ensayo de una semana con uso registrado en el teléfono. Chequeos del grupo intervenido: 85,51 a 83,78 (tabla 1, p. 174).</p></div>\n</div>",
 "g4": "<summary><div class=\"vis\" id=\"v4\"></div>\n<div class=\"titular\"><h2>Tenía un propósito y terminó en RRSS</h2><span class=\"abrir\"><span></span></span></div></summary>\n<div class=\"lectura\">\n<div><h3>Qué significa</h3><p>Cuando alguien abre el teléfono para comunicarse con otra persona, 6 de cada 10 veces se desvía y termina navegando redes sociales. Las otras 4 cumple lo que buscaba.</p><p>La intención existe al desbloquear, pero no dura: el camino la desvía.</p></div>\n<div><h3>Fuente</h3><blockquote>“When participants intended to communicate with other people, 60% of the time they deviated from this intention and browsed social media” (Guo et al., 2025, p. 17).</blockquote>\n<p class=\"apa\">Guo, L., Fu, Y., Lin, X., Xu, X., Chang, Y.-J., &amp; Hiniker, A. (2025). What social media use do people regret? An analysis of 34K smartphone screenshots with multimodal LLM. En <i>Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems</i>. ACM. https://doi.org/10.1145/3706598.3713724</p>\n<p class=\"muestra\">Muestra: 17 usuarios de Android, Estados Unidos; 3.946 sesiones de uso.</p></div>\n</div>",
 "g5": "<summary><div class=\"vis\" id=\"v5\"></div>\n<div class=\"titular\"><h2>De 152 personas que quisieron usarlo menos, solo 1 de cada 3 lo logró</h2><span class=\"abrir\"><span></span></span></div></summary>\n<div class=\"lectura\">\n<div><h3>Qué significa</h3><p>Cada punto es una persona que intentó reducir el tiempo que pasa en el teléfono. 94 no lo lograron; 58 sí, un 38 %, cerca de 1 de cada 3.</p><p>Querer usar menos el teléfono no alcanza: la voluntad sola pierde contra el hábito.</p></div>\n<div><h3>Fuente</h3><blockquote>“83% (n=152) of participants had tried to control their smartphone usage time; among them, 58 (mean=5.3 h) participants were able to reduce their screen time, while 94 (mean=5.8 h) participants failed to do so” (Chen et al., 2023, p. 5).</blockquote>\n<p class=\"apa\">Chen, X., Hedman, A., Distler, V., &amp; Koenig, V. (2023). Do persuasive designs make smartphones more addictive? A mixed-methods study on Chinese university students. <i>Computers in Human Behavior Reports, 10</i>, Artículo 100299. https://doi.org/10.1016/j.chbr.2023.100299</p>\n<p class=\"muestra\">Muestra: 183 universitarios chinos de 18 a 26 años, autorreporte.</p></div>\n</div>"
};
// Dónde va cada lámina, por constructo.
const POR_CONSTRUCTO = { c1: ['g5'], c2: ['g3'], c3: ['g1', 'g2'], c4: ['g4'] };
function lamina(id, raiz) {
  const v = 'v' + id.slice(1);
  return `<details class="lamina" id="${id}">` + HTML[id].replace(`<div class="vis" id="${v}"></div>`, `<div class="vis">${OUT[v].split('__RAIZ__').join(raiz)}</div>`) + '</details>';
}
module.exports = { lamina, POR_CONSTRUCTO };
