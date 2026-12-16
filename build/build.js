// Genera el sitio en docs/ a partir de content/ (Markdown) y data/ (JSON).
// Uso: npm run build
'use strict';
const fs = require('fs');
const path = require('path');
const { Marked } = require('marked');
const { lamina, POR_CONSTRUCTO } = require('./laminas.js');

const RAIZ = path.join(__dirname, '..');
const SALIDA = path.join(RAIZ, 'docs');
const leerJSON = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', f), 'utf8'));

const NAV = leerJSON('navegacion.json');
const FUENTES = leerJSON('fuentes.json').sort((a, b) => a.corto.localeCompare(b.corto, 'es'));
const CITAS = leerJSON('citas.json');
const CONCEPTOS = leerJSON('conceptos.json');
const CAMBIOS = leerJSON('cambios.json').sort((a, b) => b.fecha.localeCompare(a.fecha));
const F = Object.fromEntries(FUENTES.map((f) => [f.id, f]));
const CONSTRUCTOS = { c1: 'C1 Uso problemático', c2: 'C2 Mecanismos adictivos', c3: 'C3 Hábito de chequeo', c4: 'C4 Intencionalidad de uso' };
const ESTADOS = { vigente: ['Vigente', 'est-vigente'], 'en revisión': ['En revisión', 'est-revision'], pendiente: ['Pendiente', 'est-pendiente'], borrador: ['Borrador', 'est-borrador'] };
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const VERSION = CAMBIOS[CAMBIOS.length - 1].fecha;

// ---------- utilidades ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sinTags = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const slug = (s) => sinTags(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fecha = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}`; };
const ICONO_BUSCAR = '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const ICONO_MENU = '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const FLECHA = '<svg class="icono flecha" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>';

function escribir(url, html) {
  const destino = url.endsWith('.html') ? path.join(SALIDA, url) : path.join(SALIDA, url, 'index.html');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, html);
}
// prefijo relativo desde una URL de página hasta la raíz del sitio
const prefijo = (url) => (url === '' || url.endsWith('.html') ? './' : '../'.repeat(url.split('/').filter(Boolean).length));

// ---------- front matter ----------
function frontMatter(txt) {
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?/);
  const datos = {};
  if (!m) return { datos, cuerpo: txt };
  for (const linea of m[1].split('\n')) {
    const i = linea.indexOf(':');
    if (i > 0) datos[linea.slice(0, i).trim()] = linea.slice(i + 1).trim().replace(/^"(.*)"$/, '$1');
  }
  return { datos, cuerpo: txt.slice(m[0].length) };
}

// ---------- piezas reutilizables ----------
function chipsEstado(estado, actualizado) {
  const e = ESTADOS[estado] || ESTADOS.vigente;
  const partes = [];
  if (e !== ESTADOS.vigente) partes.push(`<span class="estado-txt ${e[1]}">${e[0]}</span>`);
  if (actualizado) partes.push(`<time datetime="${actualizado}"><span class="sr">Actualizado el </span>${fecha(actualizado)}</time>`);
  return partes.length ? `<span class="estado">${partes.join(' · ')}</span>` : '';
}
// Comentario de trabajo dirigido a Ama: se ve como un comentario, no como contenido.
function comentario(html) {
  return `<aside class="comentario" aria-label="Comentario de Claude"><span class="avatar" aria-hidden="true">C</span><div class="com-cuerpo"><p class="com-autor">Claude</p>${/^\s*<p/.test(html) ? html : `<p>${html}</p>`}</div></aside>`;
}
// Versión por contenido de una imagen, para que el navegador no use una copia vieja al reemplazarla.
function verImg(arch) { try { return '?v=' + require('crypto').createHash('md5').update(fs.readFileSync(path.join(RAIZ, 'assets', 'img', arch))).digest('hex').slice(0, 8); } catch (e) { return ''; } }
// Imagen pendiente: marca el lugar y el concepto que debe ilustrar.
function imagenPendiente(concepto, clase = '', id = '', raiz = '') {
  const ext = id && ['webp', 'jpg', 'png', 'svg'].find((e) => fs.existsSync(path.join(RAIZ, 'assets', 'img', `${id}.${e}`)));
  if (ext) {
    return `<figure class="ph-imagen ilustracion${clase ? ' ' + clase : ''}"><img src="${raiz}assets/img/${id}.${ext}${verImg(id + '.' + ext)}" alt="${esc(concepto)}" width="1600" height="1200" decoding="async"></figure>`;
  }
  return `<figure class="ph-imagen${clase ? ' ' + clase : ''}"><div class="ph-caja"><span class="ph-tag">Imagen pendiente</span><p>${esc(concepto)}</p></div></figure>`;
}
// Etiqueta desplegable con la definición de un constructo o concepto.
let _DEF = null;
function etiquetaClave(id, texto, raiz) {
  if (!_DEF) {
    _DEF = {};
    for (const c of leerJSON('constructos.json')) _DEF[c.id] = { def: c.definicion.split('. ')[0] + '.', url: `marco-teorico/${SLUG_C[c.id]}/` };
    for (const k of leerJSON('conceptos.json')) _DEF[k.id] = { def: k.definicion, url: `marco-teorico/conceptos/${k.id}/` };
  }
  const d = _DEF[id];
  if (!d) throw new Error('Palabra clave desconocida: ' + id);
  return `<details class="tag"><summary>${esc(texto)}</summary><div class="tag-pop"><p>${esc(d.def)}</p><a class="ver-mas" href="${raiz}${d.url}">Ver más</a></div></details>`;
}
function enlaceFuente(id, raiz, texto) {
  const f = F[id];
  if (!f) throw new Error('Fuente desconocida: ' + id);
  return `<a class="autor" href="${raiz}fuentes/${id}/">${esc(texto || f.corto)}</a>`;
}
const SLUG_C = { c1: 'c1-uso-problematico', c2: 'c2-mecanismos-adictivos', c3: 'c3-habito-de-chequeo', c4: 'c4-intencionalidad-de-uso' };
function chipConstructo(c, raiz) { return raiz === undefined ? `<span class="chip">${esc(CONSTRUCTOS[c])}</span>` : `<a class="chip" href="${raiz}marco-teorico/${SLUG_C[c]}/">${esc(CONSTRUCTOS[c])}</a>`; }
function paginaCita(c) {
  if (!c.pagina) return '<span class="pv">Página por verificar</span>';
  if (c.pagina_estado !== 'verificada') return `${esc(c.pagina)} <span class="pv">(por verificar)</span>`;
  return c.pagina_metodo === 'contada' ? `<span title="Página calculada contando desde la primera página del PDF">${esc(c.pagina)}</span>` : esc(c.pagina);
}
const autorAnio = (f) => f.corto.replace(/\s*\((\d{4}[a-z]?)\)\s*$/, ', $1');
function paginaApa(c) {
  if (!c.pagina) return '<span class="pv">p. por verificar</span>';
  const p = esc(c.pagina);
  return c.pagina_estado !== 'verificada' ? `${p} <span class="pv">(por verificar)</span>` : p;
}
function bloqueCita(c, raiz, opciones = {}) {
  const larga = c.texto.length > 520;
  const fuente = F[c.fuente];
  const voz = c.voz === 'participante' ? ' <span class="meta">(voz de participante)</span>' : '';
  return `<figure class="cita${c.tipo === 'clave' ? ' clave' : ''}${larga ? ' larga' : ''}" id="cita-${c.id}" data-item data-fuente="${c.fuente}" data-constructo="${c.constructos.join(' ')}" data-tipo="${c.tipo}" data-estado="${c.pagina_estado === 'verificada' ? 'verificada' : 'por-verificar'}">
<blockquote lang="en"><p>${esc(c.texto)}</p></blockquote>
<figcaption class="pie"><span class="apa-cita">(${opciones.sinFuente ? '' : enlaceFuente(c.fuente, raiz, autorAnio(fuente)) + ', '}${paginaApa(c)})</span>${voz}
<span class="row">${c.tipo === 'clave' ? '<span class="chip pl">Cita clave</span>' : ''}${c.constructos.map((x) => chipConstructo(x, raiz)).join('')}</span>
<span class="enlaces">${enlacesCita(c, fuente, raiz)}<a href="${raiz}fuentes/${c.fuente}/#cita-${c.id}" aria-label="Enlace permanente a esta cita de ${esc(fuente.corto)}">Enlace</a></span></figcaption>
${c.nota ? `<p class="nota">${esc(c.nota)}</p>` : ''}
</figure>`;
}

// Enlaces de una cita al lugar del texto: el PDF local en su página y el artículo en línea con la frase resaltada.
function fragmentoTexto(t) {
  const limpio = (x) => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const corte = t.split(/\[|…|\.\.\.|”|“|"/)[0];
  const w = corte.split(/\s+/).map(limpio).filter(Boolean);
  const enc = (x) => encodeURIComponent(x).replace(/-/g, '%2D').replace(/,/g, '%2C');
  if (w.length < 4) return null;
  if (w.length <= 12) return enc(w.join(' '));
  return enc(w.slice(0, 6).join(' ')) + ',' + enc(w.slice(-4).join(' '));
}
function enlacesCita(c, f, raiz) {
  let h = '';
  if (f.pdf_local && c.pdf_pagina) h += `<a class="pdf-local" href="${raiz}${encodeURI(f.pdf_local).replace(/\?/g, '%3F').replace(/#/g, '%23')}#page=${c.pdf_pagina}" title="Abre tu copia local del PDF en la página de la cita">PDF, ${esc(c.pagina || 'p. ' + c.pdf_pagina)}</a>`;
  const frag = f.doi ? fragmentoTexto(c.texto) : null;
  if (frag) h += `<a href="${f.doi}#:~:text=${frag}" title="Abre el artículo en línea y resalta la frase, si la revista muestra el texto completo">En línea</a>`;
  return h;
}
// Atajos dentro del Markdown: [[fuente:id]], [[fuente:id|texto]], [[cita:id]], [[estado:en revisión|2026-12-02]], [[pv]]
function atajos(html, raiz) {
  html = html.replace(/<p>\s*\[\[cita:([\w-]+)\]\]\s*<\/p>/g, (_, id) => {
    const c = CITAS.find((x) => x.id === id);
    if (!c) throw new Error('Cita desconocida: ' + id);
    return bloqueCita(c, raiz);
  });
  html = html.replace(/\[\[fuente:([\w-]+)(?:\|([^\]]+))?\]\]/g, (_, id, t) => enlaceFuente(id, raiz, t));
  html = html.replace(/\[\[estado:([^|\]]+)(?:\|([\d-]+))?\]\]/g, (_, e, f) => `<span class="row">${chipsEstado(e.trim(), f)}</span>`);
  html = html.replace(/\[\[clave:([\w-]+)\|([^\]]+)\]\]/g, (_, id, t) => etiquetaClave(id, t, raiz));
  html = html.replace(/<p>\s*\[\[(comentario|imagen):([^\]]+)\]\]\s*<\/p>/g, (_, k, t) => `[[${k}:${t}]]`);
  html = html.replace(/\[\[comentario:([^\]]+)\]\]/g, (_, t) => comentario(t));
  html = html.replace(/\[\[circulo\]\]/g, () => circulo());
  html = html.replace(/\[\[imagen:(?:([\w-]+)\|)?([^\]]+)\]\]/g, (_, id, t) => imagenPendiente(t, '', id, raiz));
  html = html.replace(/<p>\s*\[\[grafico:([\w-]+)\]\]\s*<\/p>/g, (_, id) => grafico(id, raiz));
  html = html.replace(/<p>\s*\[\[enc:([\w-]+)\]\]\s*<\/p>/g, (_, id) => encuesta(id));
  html = html.replace(/<p>\s*\[\[contextos\]\]\s*<\/p>/g, () => tarjetasContextos(raiz));
  html = html.replace(/<p>\s*\[\[comparacion\]\]\s*<\/p>/g, () => tablaComparacion());
  html = html.replace(/\[\[pv\]\]/g, '<span class="pv">[por verificar]</span>');
  html = html.replace(/href="\/(?!\/)/g, `href="${raiz}`); // enlaces internos escritos como /ruta/
  return html;
}

function markdown(cuerpo, raiz) {
  const titulos = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const texto = this.parser.parseInline(tokens);
        const id = slug(texto);
        if (depth === 2 || depth === 3) titulos.push({ id, texto: sinTags(texto), nivel: depth });
        return `<h${depth} id="${id}">${texto}</h${depth}>\n`;
      },
    },
  });
  const tokens = marked.lexer(cuerpo);
  const bloques = tokens.map((t) => atajos(marked.parser(Object.assign([t], { links: tokens.links })), raiz).trim()).filter(Boolean);
  return { html: componer(bloques), titulos };
}

// Regla de composición: el texto corrido va en su columna de lectura y lo que lo acompaña
// (notas, citas, destacados, comentarios, cifras chicas) se pone al lado, no debajo.
// Cada grupo de párrafos seguido de acompañantes forma una fila de dos columnas.
const ES_LATERAL = /^<(div class="(note|band)|blockquote|aside class="comentario|figure class="cita|figure class="grafico"(?! en-linea))/;
const ES_PROSA = /^<(p|ul|ol)[ >]/;
function componer(bloques) {
  const out = [];
  for (let i = 0; i < bloques.length; i++) {
    if (!ES_LATERAL.test(bloques[i])) { out.push(bloques[i]); continue; }
    const lat = [];
    while (i < bloques.length && ES_LATERAL.test(bloques[i])) lat.push(bloques[i++]);
    i--;
    const txt = [];
    while (out.length && ES_PROSA.test(out[out.length - 1]) && !/^<p>\s*<\/p>$/.test(out[out.length - 1])) txt.unshift(out.pop());
    out.push(txt.length ? `<div class="fila"><div class="fila-txt">${txt.join('\n')}</div><div class="fila-lat">${lat.join('\n')}</div></div>` : lat.join('\n'));
  }
  return out.join('\n');
}


// ---------- gráficos de datos ----------
// Cifras tomadas del texto de las páginas (verificadas en sus fuentes). Énfasis en acento, contexto en gris con etiqueta directa.
const GA = '#7d075c', GG = '#c3ccd6', GT = '#2b4052', GT2 = '#3f5e78';
const GRAFICOS = {
  autoiniciados: () => {
    let celdas = '';
    for (let i = 0; i < 100; i++) {
      const x = (i % 10) * 22, y = Math.floor(i / 10) * 22;
      celdas += `<rect x="${x}" y="${y}" width="18" height="18" rx="4" fill="${i < 89 ? GA : GG}"/>`;
    }
    return { svg: `<svg viewBox="0 0 218 218" class="g-waffle" role="img" aria-label="De cada 100 interacciones con el teléfono, 89 las inicia la persona y 11 una notificación."><title>89 de 100 interacciones las inicia la persona</title>${celdas}</svg>`,
      datos: `<p class="g-cifra"><strong>89</strong> de cada 100 las inicia la persona</p><p class="g-leyenda"><span class="g-punto" style="background:${GA}"></span>Iniciadas por la persona <span class="g-punto" style="background:${GG}"></span>Gatilladas por una notificación (11)</p>`,
      fuente: 'heitmayer-lahlou-2021', pie: 'Interacciones con el smartphone registradas en video en primera persona.' };
  },
  'cada-cinco-minutos': () => {
    let marcas = '';
    for (let m = 0; m <= 60; m += 5) marcas += `<line x1="${10 + m * 5}" y1="${m % 15 === 0 ? 34 : 38}" x2="${10 + m * 5}" y2="46" stroke="${GG}" stroke-width="1.5"/>`;
    let desb = '';
    for (let m = 5; m <= 60; m += 5) desb += `<circle cx="${10 + m * 5}" cy="22" r="6" fill="${GA}"><title>Minuto ${m}</title></circle>`;
    const et = [0, 15, 30, 45, 60].map((m) => `<text x="${10 + m * 5}" y="62" text-anchor="middle" font-size="11" fill="${GT2}">${m} min</text>`).join('');
    return { svg: `<svg viewBox="-12 0 340 70" role="img" aria-label="Cerca de un desbloqueo cada cinco minutos: unos doce en una hora."><line x1="10" y1="46" x2="310" y2="46" stroke="${GT}" stroke-width="1.5"/>${marcas}${desb}${et}</svg>`,
      datos: `<p class="g-cifra"><strong>12</strong> desbloqueos en una hora, uno cada cinco minutos, en cualquier lugar</p>`,
      fuente: 'heitmayer-lahlou-2021', pie: 'El contexto cambia cuánto dura cada uso, no cada cuánto ocurre.' };
  },
  universitarios: () => {
    const persona = (x, on) => `<g fill="${on ? GA : GG}"><circle cx="${x}" cy="14" r="10"/><rect x="${x - 15}" y="28" width="30" height="34" rx="12"/></g>`;
    const horas = 5.6, w = 288;
    return { svg: `<svg viewBox="0 0 300 150" role="img" aria-label="Uno de cada cuatro universitarios reporta múltiples conductas de uso problemático; 5,6 horas diarias de pantalla en promedio.">${[0, 1, 2, 3].map((i) => persona(30 + i * 52, i === 0)).join('')}
<rect x="6" y="104" width="${w}" height="14" rx="4" fill="${GG}"/><rect x="6" y="104" width="${(w * horas / 24).toFixed(1)}" height="14" rx="4" fill="${GA}"/>
<text x="6" y="138" font-size="11" fill="${GT2}">0 h</text><text x="${6 + w * horas / 24}" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="${GT}">5,6 h</text><text x="${6 + w}" y="138" text-anchor="end" font-size="11" fill="${GT2}">24 h</text></svg>`,
      datos: `<p class="g-cifra"><strong>1 de 4</strong> universitarios con múltiples conductas de uso problemático, y <strong>5,6 h</strong> de pantalla al día</p>`,
      fuente: 'chen-2023', pie: 'Universitarios de 18 a 26 años.' };
  },
  'notificaciones-apagadas': () => {
    const fila = (y, et, v, max, on) => `<text x="0" y="${y - 6}" font-size="11" fill="${GT2}">${et}</text><rect x="0" y="${y}" width="${Math.max(4, 230 * v / max).toFixed(1)}" height="14" rx="4" fill="${on ? GA : GG}"/><text x="${Math.max(4, 230 * v / max) + 6}" y="${y + 11}" font-size="12" font-weight="700" fill="${GT}">${String(v).replace('.', ',')}</text>`;
    const panel = (y0, tit, base, sin) => `<text x="0" y="${y0}" font-size="12" font-weight="700" fill="${GT}">${tit}</text>${fila(y0 + 22, 'Semana normal', base, Math.max(base, sin), false)}${fila(y0 + 56, 'Semana sin notificaciones', sin, Math.max(base, sin), true)}`;
    return { svg: `<svg viewBox="0 -4 300 182" role="img" aria-label="Al apagar las notificaciones bajaron de 154 a 8,17 por día, pero los chequeos solo pasaron de 85,51 a 83,78 por día.">${panel(10, 'Notificaciones por día', 154, 8.17)}${panel(100, 'Chequeos por día', 85.51, 83.78)}</svg>`,
      datos: `<p class="g-cifra"><strong>−95 %</strong> notificaciones, y los chequeos casi no cambian</p>`,
      fuente: 'dekker-2025', pie: 'Grupo que apagó las notificaciones una semana. N = 205 adultos, Países Bajos, edad media 24,5; uso registrado en el teléfono. Cada panel tiene su propia escala.', enLinea: true };
  },
};
function grafico(id, raiz) {
  const g = GRAFICOS[id];
  if (!g) throw new Error('Gráfico desconocido: ' + id);
  const x = g();
  return `<figure class="grafico${x.enLinea ? ' en-linea' : ''}">${x.svg}${x.datos}<figcaption>${esc(x.pie)} Fuente: ${enlaceFuente(x.fuente, raiz, autorAnio(F[x.fuente]))}.</figcaption></figure>`;
}

// ---------- encuesta inicial y contextos ----------
const MET = leerJSON('metodologia.json');
const ENC = leerJSON('encuesta.json');
const pc = (n, t) => Math.round((100 * n) / t);
const fmtPc = (v) => `${v} %`;
// Gráfico de barras horizontales en HTML: filas [{et, v, n?, nota?, enf?}], v en porcentaje.
function barras(filas, { titulo, pie, escala = 100, sufijo = ' %' } = {}) {
  const li = filas.map((f) => `<li><span class="et">${esc(f.et)}${f.n ? `<small>${esc(f.n)}</small>` : ''}</span><span class="pista"><i${f.enf ? ' class="enf"' : ''} style="width:${Math.max(1, (100 * f.v) / escala).toFixed(1)}%"></i></span><b>${f.v}${sufijo}</b></li>`).join('');
  return `<figure class="dato">${titulo ? `<h3>${esc(titulo)}</h3>` : ''}<ul class="barras">${li}</ul><figcaption>${esc(pie || '')}${pie ? ' ' : ''}Fuente: encuesta inicial, n = ${ENC.n}.</figcaption></figure>`;
}
// Barra apilada por fila: segmentos [{et, v, clase}], con v como conteo.
function apilada(filas, leyenda, { titulo, pie } = {}) {
  const li = filas.map((f) => { const t = f.segs.reduce((a, x) => a + x.v, 0); return `<li><span class="et">${esc(f.et)}<small>n = ${t}</small></span><span class="pista apil">${f.segs.map((x, i) => `<i class="s${i}" style="width:${(100 * x.v / t).toFixed(1)}%" title="${esc(leyenda[i])}: ${x.v}">${x.v / t >= 0.07 ? pc(x.v, t) : ''}</i>`).join('')}</span></li>`; }).join('');
  return `<figure class="dato">${titulo ? `<h3>${esc(titulo)}</h3>` : ''}<p class="g-leyenda">${leyenda.map((l, i) => `<span class="g-punto s${i}"></span>${esc(l)}`).join(' ')}</p><ul class="barras apiladas">${li}</ul><figcaption>${esc(pie || '')}${pie ? ' ' : ''}Porcentaje dentro de cada fila. Fuente: encuesta inicial, n = ${ENC.n}.</figcaption></figure>`;
}
function percepcionSVG() {
  const P = ENC.percepcion, pares = P.pares, fila = 5.2, ml = 8, w = 300, max = 220;
  const x = (v) => ml + (v / max) * (w - ml - 8);
  let g = '';
  [0, 50, 100, 150, 200].forEach((v) => { g += `<line x1="${x(v)}" y1="18" x2="${x(v)}" y2="${18 + pares.length * fila}" stroke="${GG}" stroke-width="1" stroke-dasharray="2 3"/><text x="${x(v)}" y="12" text-anchor="middle" font-size="10" fill="${GT2}">${v}</text>`; });
  pares.forEach(([creido, real], i) => {
    const y = 18 + i * fila + fila / 2, sub = real > creido;
    g += `<line x1="${x(creido)}" y1="${y}" x2="${x(real)}" y2="${y}" stroke="${sub ? GA : GG}" stroke-width="1.4"/><circle cx="${x(creido)}" cy="${y}" r="1.9" fill="#fff" stroke="${GT2}" stroke-width="1"/><circle cx="${x(real)}" cy="${y}" r="2" fill="${sub ? GA : GT2}"/>`;
  });
  return `<svg viewBox="0 0 ${w} ${22 + pares.length * fila}" role="img" aria-label="Cada fila es una persona: el círculo vacío marca los desbloqueos diarios que creía y el punto, los que registra su teléfono. ${P.subestiman} de ${P.n} registran más de lo que creían.">${g}</svg>`;
}
const tabla = (cab, filas, { clase = '' } = {}) => `<div class="tw"><table${clase ? ` class="${clase}"` : ''}><thead><tr>${cab.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const cnt = (n, t) => `${n} (${pc(n, t)} %)`;
const ENC_BLOQUES = {
  area: () => barras(Object.entries(ENC.perfil.area).map(([et, n]) => ({ et, v: pc(n, ENC.n), n: `${n} personas`, enf: et.startsWith('Arte') })), { titulo: 'Área de estudio', pie: 'Mitad de la muestra viene de arte, diseño o arquitectura.' }),
  'uso-situacion': () => barras(ENC.uso_situacion.map((f) => ({ et: f.et, v: f.pct, enf: f.et.startsWith('Estudiando por') })), { titulo: 'Quienes usan el celular mucho o bastante, según la situación', pie: 'Escala de 0 (casi nada) a 4 (mucho); se cuentan 3 y 4.' }),
  ubicacion: () => barras(ENC.ubicacion.map((f) => ({ et: f.et, v: f.pct, n: `${f.alto} de ${f.n}`, enf: f.et.includes('a la vista') })), { titulo: 'Uso estudiando sola, según dónde deja el celular', pie: 'Porcentaje que lo usa mucho o bastante.' }),
  'ultimo-lugar': () => tabla(['Lugar del último desbloqueo', 'Personas', 'Se arrepiente', 'Quedó peor que antes', 'Terminó en otra cosa', 'Más de 15 minutos', 'Entró con emoción negativa'],
    ENC.ultimo_lugar.map((f) => [esc(f.et), f.n, cnt(f.arrepiente, f.n), cnt(f.peor, f.n), cnt(f.otra_cosa, f.n), cnt(f.largo, f.n), cnt(f.negativa, f.n)]), { clase: 'tabla-datos' }),
  emocion: () => apilada([['Entró con una emoción negativa', 'negativa'], ['No entró con una emoción negativa', 'ninguna']].map(([et, k]) => ({ et, segs: [{ v: ENC.emocion[k].peor }, { v: ENC.emocion[k].igual }, { v: ENC.emocion[k].mejor }] })), ['Salió peor', 'Salió igual', 'Salió mejor'], { titulo: 'Cómo salió del último desbloqueo, según cómo entró' }),
  motivo: () => barras(ENC.motivo.map((f) => ({ et: f.et, v: pc(f.arrepiente, f.n), n: `${f.arrepiente} de ${f.n}`, enf: ['Escapar', 'Casi sin', 'Distraerse'].some((p) => f.et.startsWith(p)) })).sort((a, b) => b.v - a.v), { titulo: 'Se arrepiente del último desbloqueo, según su motivo', pie: 'En color, los usos sin propósito.' }),
  duracion: () => barras(ENC.duracion.map((f) => ({ et: f.et, v: pc(f.arrepiente, f.n), n: `${f.arrepiente} de ${f.n}`, enf: f.et.startsWith('5 a') || f.et.startsWith('15') || f.et.startsWith('Más') })), { titulo: 'Se arrepiente del último desbloqueo, según cuánto duró' }),
  'uso-problematico': () => apilada([{ et: 'Cree que su uso es problemático', segs: ['Sí', 'A veces', 'No'].map((k) => ({ v: ENC.uso_problematico[k] })) }], ['Sí', 'A veces', 'No'], { titulo: '¿Sientes que tu uso del celular es problemático?', pie: 'La pregunta se agregó después de iniciada la aplicación: 6 personas no la respondieron.' }),
  percepcion: () => { const P = ENC.percepcion; return `<figure class="dato percepcion"><h3>Desbloqueos por día: lo que creía y lo que registra su teléfono</h3>${percepcionSVG()}<p class="g-cifra"><strong>${P.subestiman} de ${P.n}</strong> desbloquean más de lo que creen</p><p class="g-leyenda"><span class="g-punto s3"></span>Lo que creía <span class="g-punto s0"></span>Lo que registra su teléfono, cuando es mayor <span class="g-punto s2"></span>Cuando es menor</p><figcaption>Cada fila es una persona, ordenadas de menos a más desbloqueos reales. Mediana creída: ${P.mediana_creida}; mediana registrada: ${P.mediana_real}. Fuente: encuesta inicial, n = ${P.n} personas con ambos datos.</figcaption></figure>`; },
  'frases-habito': () => frases([/sin que me llegue/, /termino haciendo otra/, /sin darme cuenta/]),
  'frases-ciclo': () => frases([/me siento mal/, /peor después/, /sentir mejor/], /peor después/),
  'frases-dolor': () => frases([/diseñadas/, /usar menos/, /cuesta dejarlo/, /control/], /control/),
  intento: () => apilada([{ et: '¿Has intentado usar menos el celular?', segs: Object.values(ENC.intento).map((v) => ({ v })) }], Object.keys(ENC.intento), { titulo: 'Intentos de usar menos el celular' }),
  estrategias: () => barras(ENC.estrategias.items.map((f) => ({ et: f.et, v: pc(f.n, ENC.estrategias.n), n: `${f.n} de ${ENC.estrategias.n}` })), { titulo: 'Qué probaron quienes intentaron usar menos el celular', pie: 'Podían marcar varias.' }),
  genero: () => tabla(['Frase (de acuerdo)', `Mujeres (n = ${ENC.genero_n.mujeres})`, `Hombres (n = ${ENC.genero_n.hombres})`, 'Diferencia'], ENC.genero_frases.map((f) => [esc(f.et), fmtPc(f.mujeres), fmtPc(f.hombres), `${Math.abs(f.mujeres - f.hombres)} ${Math.abs(f.mujeres - f.hombres) === 1 ? 'punto' : 'puntos'}`]), { clase: 'tabla-datos' }),
  perfiles: () => {
    const P = ENC.perfiles;
    const cortos = { 'Género': ['Mujeres', 'hombres'], 'Edad': ['20 a 23 años', '24 o más'], 'Ocupación': ['Estudia', 'no estudia'], 'Cómo estudia': ['Mayormente sola', 'con otras personas'], 'Dónde deja el celular': ['Celular a la vista', 'guardado'], 'Área': ['Diseño', 'otras áreas'] };
    const filas = [...P.segmentos.map((s) => ({ et: cortos[s.seg] || [s.a, s.b], va: s.va, vb: s.vb })), { et: ['Perfil que resalta', 'resto'], va: P.perfil.va, vb: P.perfil.vb, fin: true }];
    const panel = (k) => `<div class="pf-panel"><h4>${esc(P.indicadores[k])}</h4><ul>${filas.map((f) => { const a = f.va[k], b = f.vb[k], lo = Math.min(a, b), d = Math.abs(a - b); return `<li class="${f.fin ? 'pf-fin' : ''}${d >= 15 ? ' pf-dif' : ''}"><span class="pf-et">${esc(f.et[0])} <small>frente a ${esc(f.et[1])}</small></span><span class="pf-pista"><i class="pf-lin" style="left:${lo}%;width:${d}%"></i><i class="pf-b" style="left:${b}%" title="${esc(f.et[1])}: ${b} %"></i><i class="pf-a" style="left:${a}%" title="${esc(f.et[0])}: ${a} %"></i></span><span class="pf-v">${a} <small>· ${b}</small></span></li>`; }).join('')}</ul></div>`;
    return `<figure class="dato perfiles"><h3>Cada grupo frente a su contraparte</h3><p class="g-leyenda"><span class="g-punto s0"></span>Grupo nombrado primero <span class="g-punto s3"></span>Su contraparte</p><div class="pf-grid">${P.indicadores.map((_, k) => panel(k)).join('')}</div><figcaption>Porcentajes de 0 a 100. Línea marcada: diferencia de 15 puntos o más. Fuente: encuesta inicial, n = ${ENC.n}.</figcaption></figure>`;
  },
  voluntarios: () => {
    const V = ENC.voluntarios;
    const li = V.map((v) => `<li class="${v.cumple ? 'cumple' : v.casi ? 'casi' : ''}"><strong>${esc(v.id)}</strong> ${v.edad} años · ${esc(v.ocupacion)} · ${esc(v.estudia).toLowerCase()} · ${esc(v.celular).toLowerCase()}${v.cumple ? ' <em>Coincide con el perfil</em>' : v.casi ? ' <em>Coincide, salvo el celular</em>' : ''}</li>`).join('');
    return `<ul class="voluntarios-lista">${li}</ul>`;
  },
  usuaria: () => tabla(['Indicador', `Cumple la condición (n = ${ENC.usuaria_vs_resto.n_usuaria})`, `Resto (n = ${ENC.usuaria_vs_resto.n_resto})`], ENC.usuaria_vs_resto.items.map((f) => [esc(f.et), fmtPc(f.usuaria), fmtPc(f.resto)]), { clase: 'tabla-datos' }),
};
function frases(patrones, enf) {
  const filas = patrones.map((re) => ENC.frases.find((f) => re.test(f.et))).map((f) => ({ et: f.et, v: f.pct, n: `${f.n} de ${ENC.n}`, enf: enf ? enf.test(f.et) : true }));
  return barras(filas, { titulo: 'Quienes están de acuerdo con cada frase', pie: 'Escala de 1 a 5; se cuentan 4 y 5.' });
}
function encuesta(id) {
  const f = ENC_BLOQUES[id];
  if (!f) throw new Error('Bloque de encuesta desconocido: ' + id);
  return f();
}
const nivelChip = (v) => `<span class="nivel nivel-${slug(v)}">${esc(v)}</span>`;
function tarjetasContextos(raiz) {
  return `<div class="grid g3 ctx-grid">${MET.contextos.map((c) => {
    const hay = ['webp', 'jpg', 'png'].find((e) => fs.existsSync(path.join(RAIZ, 'assets', 'img', `ctx-${c.n}.${e}`)));
    const img = hay
      ? `<img class="ctx-img" src="${raiz}assets/img/ctx-${c.n}.${hay}${verImg('ctx-' + c.n + '.' + hay)}" alt="${esc(c.titulo)}" width="1200" height="800" loading="lazy" decoding="async">`
      : `<div class="ctx-img ctx-vacia"><span class="ph-tag">Imagen pendiente</span></div>`;
    return `<details class="card ctx${c.elegido ? ' sel' : ''}" id="contexto-${c.n}"><summary>${img}<span class="ctx-num">${c.n}${c.elegido ? ' · Elegido' : ''}</span><h3>${esc(c.titulo)}</h3><p>${esc(c.situacion)}</p><span class="ctx-mas" aria-hidden="true"></span></summary><dl><div><dt>Qué dice la bibliografía</dt><dd>${esc(c.bibliografia)}</dd></div><div><dt>¿Es un problema?</dt><dd>${esc(c.problema)}</dd></div><div><dt>Por qué sirve</dt><dd>${esc(c.sirve)}</dd></div><div><dt>Cuidado</dt><dd>${esc(c.cuidado)}</dd></div></dl></details>`;
  }).join('')}</div>`;
}
function tablaComparacion() {
  return `<div class="tw"><table><caption class="sr">Comparación de los nueve contextos según cuatro criterios</caption><thead><tr><th scope="col">Contexto</th>${MET.criterios.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${MET.contextos.map((c) => `<tr${c.elegido ? ' class="top"' : ''}><th scope="row">${c.n}. ${esc(c.titulo)}${c.elegido ? ' <span class="sr">(elegido)</span>' : ''}</th>${c.valores.map((v) => `<td>${nivelChip(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// ---------- navegación ----------
function enlacesPlanos() {
  const out = [];
  for (const n of NAV) {
    if (n.url !== undefined && !n.proximamente && !n.grupo) out.push({ titulo: n.titulo, url: n.url });
    if (n.items) for (const it of n.items) if (it.url !== undefined && !n.proximamente) out.push({ titulo: it.titulo, url: it.url, grupo: n.grupo });
  }
  return out;
}
const ORDEN = enlacesPlanos();

// Estado por página para los símbolos de la barra lateral. Se llena al escribir cada página
// y se resuelve al final, cuando ya se conocen todas (ver marcarEstadosEnBarra).
const ESTADO_URL = {};
const SIMBOLO = { hecho: ['✓', 'Listo'], medias: ['▻', 'A medias o por revisar'], falta: ['✗', 'No hecho'] };
const NIVEL = { vigente: 'hecho', 'en revisión': 'medias', borrador: 'medias', pendiente: 'falta' };
function simbolo(nivel) {
  const [c, t] = SIMBOLO[nivel];
  return `<span class="est est-${nivel}" role="img" aria-label="${t}" title="${t}">${c}</span>`;
}

function barraLateral(url, raiz) {
  let h = '<ul class="nav">';
  for (const n of NAV) {
    if (n.sep) { h += '<li aria-hidden="true"><div class="sep"></div></li>'; continue; }
    if (n.grupo) {
      const activo = (n.items || []).some((it) => it.url !== undefined && (url === it.url || (it.url !== '' && url.startsWith(it.url) && it.url !== 'fuentes/'))) || (n.url && url === n.url) || (n.id === 'fuentes' && url.startsWith('fuentes/'));
      h += `<li><button type="button" class="grupo-btn${activo ? ' activo' : ''}" aria-expanded="false" aria-controls="g-${n.id}">${n.n ? `<span class="ncap">${n.n}</span>` : ''}${esc(n.grupo)}<!--sg:${n.id}-->${FLECHA}</button><ul id="g-${n.id}">`;
      for (const it of n.items) {
        if (it.url === undefined) { h += `<li><span class="prox">${esc(it.titulo)}</span></li>`; continue; }
        const actual = url === it.url || (it.url === 'fuentes/' && /^fuentes\/(?!citas\/)[\w-]+\/$/.test(url)) || (it.url === 'marco-teorico/conceptos/' && url.startsWith(it.url));
        h += `<li><a href="${raiz}${it.url}"${actual ? ' aria-current="page"' : ''}>${esc(it.titulo)}<!--st:${it.url}--></a></li>`;
      }
      h += '</ul></li>';
    } else if (n.proximamente) {
      h += `<li><span class="prox">${esc(n.titulo)}<small>En proceso</small></span></li>`;
    } else {
      h += `<li${n.herramienta ? ' class="herramienta"' : ''}><a href="${raiz}${n.url}"${url === n.url ? ' aria-current="page"' : ''}>${n.n ? `<span class="ncap">${n.n}</span>` : ''}${esc(n.titulo)}<!--st:${n.url}--></a></li>`;
    }
  }
  return h + '</ul>';
}

// Migas arriba: la ruta de la página y, al final, la sección que se está leyendo (con menú para saltar a otra)
function migas(lista, raiz, titulos = []) {
  if (!lista || !lista.length) return '';
  const partes = [{ titulo: 'Inicio', url: '' }, ...lista];
  const secciones = titulos.filter((t) => t.nivel === 2);
  const menu = secciones.length > 1 ? `<li class="migas-seccion"><details><summary><span class="sr">Sección actual: </span><span id="seccion-actual">${esc(secciones[0].texto)}</span></summary><ol>${secciones.map((t) => `<li><a href="#${t.id}">${esc(t.texto)}</a></li>`).join('')}</ol></details></li>` : '';
  return `<nav class="migas" aria-label="Ruta"><ol>${partes.map((p, i) => i === partes.length - 1 ? `<li><a href="#contenido" aria-current="page">${esc(p.titulo)}</a></li>` : p.url !== undefined ? `<li><a href="${raiz}${p.url}">${esc(p.titulo)}</a></li>` : `<li>${esc(p.titulo)}</li>`).join('')}${menu}</ol></nav>`;
}

function pasos(ant, sig, raiz) {
  if (!ant && !sig) return '';
  return `<nav class="pasos" aria-label="Página anterior y siguiente">${ant ? `<a href="${raiz}${ant.url}" rel="prev"><span>Anterior</span>${esc(ant.titulo)}</a>` : ''}${sig ? `<a class="sig" href="${raiz}${sig.url}" rel="next"><span>Siguiente</span>${esc(sig.titulo)}</a>` : ''}</nav>`;
}
function vecinos(url) {
  const i = ORDEN.findIndex((o) => o.url === url);
  return i < 0 ? [null, null] : [ORDEN[i - 1] || null, ORDEN[i + 1] || null];
}

function tablaContenidos(titulos) {
  if (titulos.length < 2) return '';
  return `<details class="toc" open><summary>En esta página</summary><nav aria-label="En esta página"><ol>${titulos.map((t) => `<li class="h${t.nivel}"><a href="#${t.id}">${esc(t.texto)}</a></li>`).join('')}</ol></nav></details>`;
}

const VERSION_ARCH = Object.fromEntries(['estilos.css', 'app.js', 'mapa.js'].map((f) => [f.split('.')[0].replace('estilos', 'css'), require('crypto').createHash('md5').update(fs.readFileSync(path.join(RAIZ, 'assets', f))).digest('hex').slice(0, 8)]));
// ---------- layout ----------
function pagina({ url, titulo, label, resumen, estado, actualizado, cuerpo, titulos = [], rastro, anterior, siguiente, descripcion, sinCabecera }) {
  const raiz = prefijo(url);
  if (estado) ESTADO_URL[url] = estado;
  let [ant, sig] = vecinos(url);
  if (anterior !== undefined) ant = anterior;
  if (siguiente !== undefined) sig = siguiente;
  const cabecera = sinCabecera ? '' : `<header class="cabecera">${estado || actualizado ? `<p class="sello">${chipsEstado(estado, actualizado)}</p>` : ''}${label ? `<p class="label">${esc(label)}</p>` : ''}<h1>${esc(titulo)}</h1>${resumen ? `<p class="resumen">${resumen}</p>` : ''}</header>`;
  return `<!DOCTYPE html>
<html lang="es" data-raiz="${raiz}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="${esc(descripcion || sinTags(resumen || '') || 'Proyecto de título Dependencia celular')}">
<title>${esc(titulo)} · Dependencia celular</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&display=swap">
<link rel="stylesheet" href="${raiz}assets/estilos.css?v=${VERSION_ARCH.css}">
<script defer src="${raiz}assets/app.js?v=${VERSION_ARCH.app}"></script>
</head>
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<header class="topbar">
<button type="button" class="btn-menu" id="btn-menu" aria-expanded="false" aria-controls="menu-lateral">${ICONO_MENU}Menú</button>
<a class="marca" href="${raiz}"><small>Proyecto de título · UDD</small><span>Dependencia celular</span></a>
<span class="espacio"></span>
<button type="button" class="btn-buscar" id="btn-buscar" aria-haspopup="dialog" aria-label="Buscar en el sitio (Ctrl o Comando más K)">${ICONO_BUSCAR}<span class="txt">Buscar</span><kbd>Ctrl K</kbd></button>
</header>
<div class="app">
<nav class="side" id="menu-lateral" aria-label="Secciones del sitio">${barraLateral(url, raiz)}</nav>
<div class="cuerpo">
${migas(rastro, raiz, titulos)}
<main id="contenido" tabindex="-1">
${cabecera}
<div class="principal">${cuerpo}</div>
</main>
</div>
</div>
<dialog class="buscador" id="buscador" aria-label="Buscar en el sitio">
<div class="barra">${ICONO_BUSCAR}<input id="buscar-input" type="search" role="combobox" aria-expanded="true" aria-controls="buscar-res" aria-autocomplete="list" placeholder="Buscar conceptos, fuentes o citas" autocomplete="off"><button type="button" class="cerrar" id="buscar-cerrar">Cerrar<span class="sr"> buscador</span></button></div>
<ul id="buscar-res" class="resultados" role="listbox" aria-label="Resultados"></ul>
<p class="ayuda"><span id="buscar-estado" role="status" class="sr"></span>Flechas para moverte, Enter para abrir, Esc para cerrar. También puedes abrirlo con la tecla /.</p>
</dialog>
</body>
</html>`;
}

// ---------- índice de búsqueda ----------
const INDICE = [];
function indexarSecciones(url, tituloPagina, html, resumen) {
  INDICE.push({ tipo: 'pagina', titulo: tituloPagina, texto: sinTags(resumen || html).slice(0, 400), url });
  const partes = html.split(/(?=<h2 )/);
  for (const p of partes) {
    const m = p.match(/^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/);
    if (!m) continue;
    INDICE.push({ tipo: 'pagina', titulo: sinTags(m[2]), ctx: tituloPagina, texto: sinTags(p.slice(m[0].length)).slice(0, 1200), url: `${url}#${m[1]}` });
  }
}

// ---------- construcción ----------
for (const e of fs.existsSync(SALIDA) ? fs.readdirSync(SALIDA) : []) if (e !== 'fuentes-pdf') fs.rmSync(path.join(SALIDA, e), { recursive: true, force: true });
fs.mkdirSync(path.join(SALIDA, 'assets'), { recursive: true });
for (const f of ['estilos.css', 'app.js', 'mapa.js']) fs.copyFileSync(path.join(RAIZ, 'assets', f), path.join(SALIDA, 'assets', f));
fs.mkdirSync(path.join(SALIDA, 'assets', 'img'), { recursive: true });
for (const f of fs.existsSync(path.join(RAIZ, 'assets', 'img')) ? fs.readdirSync(path.join(RAIZ, 'assets', 'img')) : []) fs.copyFileSync(path.join(RAIZ, 'assets', 'img', f), path.join(SALIDA, 'assets', 'img', f));
fs.writeFileSync(path.join(SALIDA, '.nojekyll'), '');
fs.writeFileSync(path.join(SALIDA, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

// 1. páginas de contenido (Markdown)
function recorrer(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? recorrer(path.join(dir, d.name)) : d.name.endsWith('.md') ? [path.join(dir, d.name)] : []);
}
const grupoDe = (url) => NAV.find((n) => n.items && n.items.some((it) => it.url === url));
const paginasContenido = [];
let portada = null;
for (const archivo of recorrer(path.join(RAIZ, 'content'))) {
  const rel = path.relative(path.join(RAIZ, 'content'), archivo).replace(/\\/g, '/');
  const url = rel === 'inicio.md' ? '' : rel.replace(/(index)?\.md$/, '').replace(/([^/])$/, '$1/');
  const { datos, cuerpo } = frontMatter(fs.readFileSync(archivo, 'utf8'));
  if (url === '') { portada = { datos, cuerpo }; continue; }
  const raiz = prefijo(url);
  const { html, titulos } = markdown(cuerpo, raiz);
  const g = grupoDe(url);
  const rastro = url === '' ? null : g ? [{ titulo: g.grupo, url: g.url }, { titulo: datos.titulo }] : [{ titulo: datos.titulo }];
  paginasContenido.push({ url, datos });
  escribir(url, pagina({ url, titulo: datos.titulo, label: datos.label, resumen: datos.resumen, estado: datos.estado, actualizado: datos.actualizado, cuerpo: `<div class="contenido">${html}</div>`, titulos: datos.toc === 'no' ? [] : titulos, rastro, sinCabecera: datos.cabecera === 'no', descripcion: datos.descripcion }));
  indexarSecciones(url, datos.titulo, html, datos.resumen);
}

// 1b. marco teórico: constructos, conceptos, mapa interactivo
const CONST = leerJSON('constructos.json');
const MAPA = leerJSON('mapa.json');
const K = Object.fromEntries(CONCEPTOS.map((k) => [k.id, k]));
const urlConstructo = (c) => `marco-teorico/${CONST.find((x) => x.id === c).slug}/`;
const urlConcepto = (id) => `marco-teorico/conceptos/${id}/`;
const nodoMapa = (href) => (MAPA.N.find((n) => n.href === href) || {}).id;
const ALIAS = { tep: 'tiempo-en-pantalla', desbloqueos: 'desbloqueo' };
for (const k of CONCEPTOS) ALIAS[slug(k.nombre)] = k.id;
// términos marcados en los argumentos (<span class="t">) pasan a ser enlaces a su concepto
function enlazarTerminos(html, raiz) {
  return html.replace(/<span class="t">([^<]+)<\/span>/g, (m, t) => {
    const id = ALIAS[slug(t)];
    if (!id) { console.warn('Término sin concepto: ' + t); return m; }
    return `<a class="t" href="${raiz}${urlConcepto(id)}" title="${esc(K[id].nombre)}: ver el concepto">${t}</a>`;
  });
}
const filaIndice = (href, titulo, texto, meta = '') => `<li><a href="${href}">${titulo}</a>${texto ? `<p>${texto}</p>` : ''}${meta ? `<span class="meta">${meta}</span>` : ''}</li>`;
const enlaceMapa = (raiz, nodo, texto = 'Ver en el mapa') => nodo ? `<a class="enlace-mapa ver-mas" href="${raiz}marco-teorico/mapa-interactivo/?nodo=${nodo}">${texto}</a>` : '';

const ESCENAS = {
  c1: 'Su mano queda pegada al teléfono con hilos estirados mientras el cuaderno sigue cerrado.',
  c2: 'La pantalla es una palanca de tragamonedas y un punto rojo de notificación tira de su mirada como un anzuelo.',
  c3: 'Desbloquea el teléfono sin mirarlo, con los ojos todavía en el libro: la mano se mueve sola.',
  c4: 'Abre el teléfono con un propósito claro; una flecha marca el camino y el resto de las apps se desvanece.',
};

// Círculo vicioso: cajas sobre un anillo elíptico; las flechas siguen el anillo y se detienen antes de cada caja.
// actual = id destacado (página de constructo) o null (figura completa).
function circulo(actual = null) {
  const C = { x: 500, y: 245 }, RX = 274, RY = 169;
  const A = '#7d075c', T = '#2b4052', G = '#c3ccd6', GT = '#8a9fb2', ROSA = '#f6eaf2';
  const nodos = {
    c3: { ang: -90, w: 188, h: 56, l: ['C3 Hábito', 'de chequeo'] },
    c4: { ang: 0, w: 196, h: 56, l: ['C4 Intencionalidad', 'de uso'] },
    c1: { ang: 90, w: 188, h: 56, l: ['C1 Uso', 'problemático'] },
    m: { ang: 180, w: 196, h: actual ? 56 : 62, l: actual ? ['Malestar'] : ['Malestar'], sub: actual ? null : 'aburrimiento, estrés, culpa' },
    c2: { w: 208, h: 58, l: ['C2 Mecanismos', 'adictivos'] },
  };
  const pt = (ang, k = 1) => [C.x + RX * k * Math.cos(ang * Math.PI / 180), C.y + RY * k * Math.sin(ang * Math.PI / 180)];
  for (const n of Object.values(nodos)) [n.x, n.y] = n.ang === undefined ? [C.x, C.y] : pt(n.ang);
  const dentro = (n, x, y, m = 12) => Math.abs(x - n.x) < n.w / 2 + m && Math.abs(y - n.y) < n.h / 2 + m;
  const anillo = [['c3', 'c4', 'desplaza a'], ['c4', 'c1', 'deriva en'], ['c1', 'm', 'deja'], ['m', 'c3', 'vuelve a gatillar']];
  const rayos = [['c3', 'fabrica'], ['c4', 'desvía'], ['c1', 'amplifica'], ['m', 'refuerza']];
  const toca = (a, b) => !actual || a === actual || b === actual || (actual === 'c1' && (a === 'm' || b === 'm')) || (actual === 'c3' && a === 'm');
  const etiqueta = actual ? `${CONSTRUCTOS[actual]} en el círculo vicioso` : 'Círculo vicioso: el hábito de chequeo desplaza la intencionalidad, que deriva en uso problemático, que deja malestar, que vuelve a gatillar el hábito. En el centro, los mecanismos adictivos alimentan cada paso.';
  const id = actual || 'todo';
  let h = `<svg viewBox="80 20 840 450" role="img" aria-label="${esc(etiqueta)}"><defs>${[['T', T], ['A', A], ['G', G]].map(([k, c]) => `<marker id="m${k}-${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('')}</defs>`;
  for (const [a, b, t] of anillo) {
    const on = toca(a, b), col = actual ? (on ? A : G) : T, mk = actual ? (on ? 'A' : 'G') : 'T';
    let a0 = nodos[a].ang, a1 = nodos[b].ang; if (a1 < a0) a1 += 360;
    while (dentro(nodos[a], ...pt(a0))) a0 += 0.5;
    while (dentro(nodos[b], ...pt(a1))) a1 -= 0.5;
    const n = 24; let d = '';
    for (let k = 0; k <= n; k++) { const [x, y] = pt(a0 + (a1 - a0) * k / n); d += `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }
    const mid = (a0 + a1) / 2, [lx, ly] = pt(mid, 1.16), cos = Math.cos(mid * Math.PI / 180);
    h += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${on ? 2.5 : 1.5}" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#m${mk}-${id})"/>`;
    h += `<text x="${lx.toFixed(1)}" y="${(ly + 5).toFixed(1)}" text-anchor="${cos > 0 ? 'start' : 'end'}" font-size="14" font-weight="700" fill="${actual && !on ? GT : (actual ? A : T)}">${t}</text>`;
  }
  for (const [b, t] of rayos) {
    const on = toca('c2', b), col = actual && !on ? G : A, n2 = nodos.c2, nb = nodos[b];
    const dx = nb.x - n2.x, dy = nb.y - n2.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    let s0 = 0, s1 = L; while (dentro(n2, n2.x + ux * s0, n2.y + uy * s0, 6)) s0 += 1; while (dentro(nb, n2.x + ux * s1, n2.y + uy * s1, 10)) s1 -= 1;
    const x0 = n2.x + ux * s0, y0 = n2.y + uy * s0, x1 = n2.x + ux * s1, y1 = n2.y + uy * s1, vert = Math.abs(uy) > 0.5;
    h += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" stroke-width="${on ? 2 : 1.5}" stroke-dasharray="4 4" marker-end="url(#m${actual && !on ? 'G' : 'A'}-${id})"/>`;
    h += `<text x="${((x0 + x1) / 2 + (vert ? 10 : 0)).toFixed(1)}" y="${((y0 + y1) / 2 + (vert ? 5 : -9)).toFixed(1)}" text-anchor="${vert ? 'start' : 'middle'}" font-size="13" font-weight="700" fill="${actual && !on ? GT : A}">${t}</text>`;
  }
  for (const [k, n] of Object.entries(nodos)) {
    const yo = k === actual;
    let fill, stroke, color;
    if (k === 'm') { const cerca = !actual || toca('c1', 'm'); fill = cerca ? ROSA : '#fff'; stroke = cerca ? A : G; color = cerca ? T : GT; }
    else if (k === 'c2') { fill = !actual || yo ? A : '#fff'; stroke = !actual || yo ? 'none' : A; color = !actual || yo ? '#fff' : A; }
    else { const cerca = !actual || anillo.some(([a, b]) => toca(a, b) && (a === k || b === k)); fill = yo ? A : !actual ? T : '#fff'; stroke = yo || !actual ? 'none' : cerca ? T : G; color = yo || !actual ? '#fff' : cerca ? T : GT; }
    const lineas = n.l.length + (n.sub ? 1 : 0), y0 = n.y - (lineas - 1) * 9 + 5;
    h += `<g><rect x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="20" fill="${fill}" stroke="${stroke}" stroke-width="${stroke === 'none' ? 0 : 1.5}"/>${n.l.map((l, i) => `<text x="${n.x}" y="${y0 + i * 18}" text-anchor="middle" font-size="15" font-weight="700" fill="${color}">${l}</text>`).join('')}${n.sub ? `<text x="${n.x}" y="${y0 + n.l.length * 18}" text-anchor="middle" font-size="13" fill="${color}">${n.sub}</text>` : ''}</g>`;
  }
  return h + '</svg>';
}
const minimapa = (actual) => circulo(actual);
// páginas de cada constructo
CONST.forEach((c, i) => {
  const url = urlConstructo(c.id);
  const raiz = prefijo(url);
  const conceptos = c.conceptos.map((id) => K[id]).filter(Boolean);
  const citas = c.citas.map((id) => CITAS.find((x) => x.id === id)).filter(Boolean);
  const titulos = [
    { id: 'conceptos', texto: 'Conceptos', nivel: 2 },
    { id: 'resumen', texto: 'Resumen', nivel: 2 },
    ...(POR_CONSTRUCTO[c.id] ? [{ id: 'en-datos', texto: 'En datos', nivel: 2 }] : []),
    { id: 'argumentos', texto: 'Argumentos', nivel: 2 },
    { id: 'relaciones', texto: 'Relación con los demás constructos', nivel: 2 },
    { id: 'fuentes', texto: 'Fuentes', nivel: 2 },
  ];
  const otros = Object.fromEntries(CONST.map((x) => [x.id, x]));
  const [primero, ...resto] = c.analisis;
  // Fuentes: pilares primero, luego las que aportan citas clave; cada una con su resumen y sus citas.
  const idsFuentes = [...new Set([...c.pilares, ...(c.apoyo_web ? [c.apoyo_web] : []), ...citas.map((x) => x.fuente)])];
  const fichaFuente = (f) => {
    const suyas = citas.filter((x) => x.fuente === f.id);
    const rol = c.pilares.includes(f.id) ? 'Pilar' : 'Apoyo';
    return `<details class="desplegable fuente-desp"><summary><span class="des-tit"><span class="autor-txt">${esc(autorAnio(f))}</span><span class="des-sub">${esc(f.titulo_base || '')}</span></span><span class="des-meta">${rol}${suyas.length ? ` · ${suyas.length} ${suyas.length === 1 ? 'cita clave' : 'citas clave'}` : ''}</span></summary><div class="des-cuerpo">${f.resumen ? `<p>${esc(f.resumen)}</p>` : ''}${suyas.map((x) => bloqueCita(x, raiz, { sinFuente: true })).join('\n')}<p class="ver-mas-fila"><a class="ver-mas" href="${raiz}fuentes/${f.id}/">Ver más</a></p></div></details>`;
  };
  const cuerpo = `<header class="hero hero-${c.id}"><p class="sello">${chipsEstado(c.estado, c.actualizado)}</p>${imagenPendiente(ESCENAS[c.id], '', c.id, raiz)}<div class="hero-txt"><p class="label">Constructo ${i + 1} · Vector ${esc(c.vector.toLowerCase())}</p><h1>${esc(c.id.toUpperCase() + ' ' + c.nombre)}</h1><p class="def">${esc(c.definicion)}</p><p class="meta">${esc(c.definicion_fuente)}</p></div></header>
<h2 id="conceptos">Conceptos</h2>
<div class="palabras-clave conceptos"><div class="tags">${conceptos.map((k) => etiquetaClave(k.id, k.nombre, raiz)).join(' ')}</div></div>
<h2 id="resumen">Resumen</h2>
<div class="contenido"><p>${esc(primero)}</p>${resto.length ? `<details class="leer-mas"><summary>Seguir leyendo</summary>${resto.map((p) => `<p>${esc(p)}</p>`).join('')}</details>` : ''}</div>
${POR_CONSTRUCTO[c.id] ? `<h2 id="en-datos">En datos</h2>
<div class="laminas">${POR_CONSTRUCTO[c.id].map((id) => lamina(id, raiz)).join('')}</div>` : ''}
<h2 id="argumentos">Argumentos</h2>
<div class="desplegables">${c.argumentos.map((a, j) => `<details class="desplegable" id="argumento-${j + 1}"><summary><span class="des-num">${j + 1}</span><span class="des-tit">${esc(a.titulo)}</span></summary><div class="des-cuerpo"><p>${enlazarTerminos(a.texto, raiz)}</p><p class="src">${esc(a.fuentes)}</p>${a.aporte ? comentario(`<p><strong>Aporte propio por formalizar.</strong> ${esc(a.aporte)}</p>`) : ''}</div></details>`).join('')}</div>
<h2 id="relaciones">Relación con los demás constructos</h2>
<div class="relaciones">
<figure class="minimapa">${minimapa(c.id)}<figcaption>${esc(c.id.toUpperCase())} en el círculo vicioso. ${enlaceMapa(raiz, c.id, 'Ver en el mapa')}</figcaption></figure>
<div class="desplegables">${Object.entries(c.relaciones).map(([o, r]) => `<details class="desplegable"><summary><span class="des-tit"><span class="des-sub">${esc(c.id.toUpperCase())} ${esc(r.verbo)}</span>${esc(o.toUpperCase() + ' ' + otros[o].nombre)}</span></summary><div class="des-cuerpo"><p>${esc(r.texto)}</p><p class="ver-mas-fila"><a class="ver-mas" href="${raiz}${urlConstructo(o)}">Ver ${esc(o.toUpperCase())}</a></p></div></details>`).join('')}</div>
</div>
<h2 id="fuentes">Fuentes</h2>
<div class="desplegables">${idsFuentes.map((id) => F[id]).filter(Boolean).map(fichaFuente).join('')}</div>
<p class="ver-mas-fila"><a class="ver-mas" href="${raiz}fuentes/?constructo=${c.id}">Ver todas las fuentes de ${esc(c.id.toUpperCase())}</a></p>`;
  const ant = i === 0 ? { titulo: 'Mapa interactivo', url: 'marco-teorico/mapa-interactivo/' } : { titulo: `${CONST[i - 1].id.toUpperCase()} ${CONST[i - 1].nombre}`, url: urlConstructo(CONST[i - 1].id) };
  const sig = CONST[i + 1] ? { titulo: `${CONST[i + 1].id.toUpperCase()} ${CONST[i + 1].nombre}`, url: urlConstructo(CONST[i + 1].id) } : { titulo: 'Conceptos', url: 'marco-teorico/conceptos/' };
  const titulo = `${c.id.toUpperCase()} ${c.nombre}`;
  escribir(url, pagina({ url, titulo, label: `Constructo ${i + 1} · Vector ${c.vector.toLowerCase()}`, estado: c.estado, actualizado: c.actualizado, cuerpo, titulos, rastro: [{ titulo: 'Marco teórico', url: 'marco-teorico/' }, { titulo }], anterior: ant, siguiente: sig, sinCabecera: true }));
  INDICE.push({ tipo: 'pagina', titulo, ctx: 'Constructo', texto: c.definicion + ' ' + c.analisis.join(' '), url });
  c.argumentos.forEach((a, j) => INDICE.push({ tipo: 'pagina', titulo: a.titulo, ctx: titulo, texto: sinTags(a.texto), url: `${url}#argumento-${j + 1}` }));
});

// páginas de cada concepto
const ordenConceptos = [...CONCEPTOS].sort((a, b) => (a.constructo || 'z').localeCompare(b.constructo || 'z') || 0);
ordenConceptos.forEach((k, i) => {
  const url = urlConcepto(k.id);
  const raiz = prefijo(url);
  const c = k.constructo ? CONST.find((x) => x.id === k.constructo) : null;
  const usos = [];
  CONST.forEach((x) => x.argumentos.forEach((a, j) => {
    if ([...a.texto.matchAll(/<span class="t">([^<]+)<\/span>/g)].some((m) => ALIAS[slug(m[1])] === k.id)) usos.push({ x, a, j });
  }));
  const citas = CITAS.filter((x) => x.tipo === 'clave' && k.fuentes.includes(x.fuente) && (!c || x.constructos.includes(c.id)));
  const titulos = [{ id: 'definicion', texto: 'Definición', nivel: 2 }];
  if (usos.length) titulos.push({ id: 'argumentos', texto: 'Dónde aparece', nivel: 2 });
  titulos.push({ id: 'fuentes', texto: 'Fuentes', nivel: 2 });
  if (citas.length) titulos.push({ id: 'citas', texto: 'Citas clave de sus fuentes', nivel: 2 });
  const cuerpo = `<h2 id="definicion">Definición</h2>
<div class="contenido"><p class="destacado">${esc(k.definicion)}</p>${k.nota ? `<p>${esc(k.nota)}</p>` : ''}</div>
<p class="row">${c ? `<a class="chip dk" href="${raiz}${urlConstructo(c.id)}">${esc(c.id.toUpperCase() + ' ' + c.nombre)}</a>` : '<span class="chip claro">Concepto general</span>'}${enlaceMapa(raiz, nodoMapa(url))}</p>
${usos.length ? `<h2 id="argumentos">Dónde aparece</h2><ul class="lista-enlaces">${usos.map(({ x, a, j }) => `<li><a href="${raiz}${urlConstructo(x.id)}#argumento-${j + 1}">${esc(a.titulo)}</a><span class="meta">${esc(x.id.toUpperCase() + ' ' + x.nombre)}, argumento ${j + 1}</span></li>`).join('')}</ul>` : ''}
<h2 id="fuentes">Fuentes</h2>
<ul class="indice">${k.fuentes.map((id) => F[id]).map((f) => filaIndice(`${raiz}fuentes/${f.id}/`, esc(f.corto), esc(f.titulo_base || ''))).join('')}</ul>
${citas.length ? `<h2 id="citas">Citas clave de sus fuentes</h2>${citas.map((x) => bloqueCita(x, raiz)).join('\n')}` : ''}`;
  const vec = (j) => ordenConceptos[j] ? { titulo: ordenConceptos[j].nombre, url: urlConcepto(ordenConceptos[j].id) } : { titulo: 'Conceptos', url: 'marco-teorico/conceptos/' };
  escribir(url, pagina({ url, titulo: k.nombre, label: c ? `Concepto · ${c.id.toUpperCase()} ${c.nombre}` : 'Concepto general', resumen: esc(k.fuentes_texto), cuerpo, titulos, rastro: [{ titulo: 'Marco teórico', url: 'marco-teorico/' }, { titulo: 'Conceptos', url: 'marco-teorico/conceptos/' }, { titulo: k.nombre }], anterior: vec(i - 1), siguiente: vec(i + 1) }));
  INDICE.push({ tipo: 'concepto', titulo: k.nombre, ctx: c ? c.id.toUpperCase() + ' ' + c.nombre : 'Concepto general', texto: k.definicion + ' ' + (k.nota || ''), url });
});

// índice de conceptos
{
  const url = 'marco-teorico/conceptos/';
  const raiz = prefijo(url);
  const grupos = [...CONST.map((c) => ({ id: c.id, titulo: `${c.id.toUpperCase()} ${c.nombre}`, items: CONCEPTOS.filter((k) => k.constructo === c.id) })), { id: 'generales', titulo: 'Conceptos generales', items: CONCEPTOS.filter((k) => !k.constructo) }];
  const cuerpo = `<p class="intro">Cada concepto tiene su página con definición, fuentes y los argumentos donde aparece. Los generales no pertenecen a un constructo: cruzan varios.</p>
${grupos.map((g) => `<h2 id="${g.id}">${esc(g.titulo)}</h2><dl class="glosario">${g.items.map((k) => `<div><dt><a href="${raiz}${urlConcepto(k.id)}">${esc(k.nombre)}</a></dt><dd>${esc(k.definicion.split('. ')[0])}.</dd></div>`).join('')}</dl>`).join('\n')}`;
  escribir(url, pagina({ url, titulo: 'Conceptos', label: 'Marco teórico', resumen: `${CONCEPTOS.length} conceptos: ${CONCEPTOS.filter((k) => k.constructo).length} de los constructos y ${CONCEPTOS.filter((k) => !k.constructo).length} generales.`, estado: 'vigente', actualizado: '2026-11-18', cuerpo, titulos: grupos.map((g) => ({ id: g.id, texto: g.titulo, nivel: 2 })), rastro: [{ titulo: 'Marco teórico', url: 'marco-teorico/' }, { titulo: 'Conceptos' }] }));
}

// mapa interactivo
{
  const url = 'marco-teorico/mapa-interactivo/';
  const raiz = prefijo(url);
  const datos = JSON.stringify(MAPA).replace(/</g, '\\u003c');
  const cuerpo = `<div class="filtros-mapa" id="filters" role="group" aria-label="Mostrar u ocultar en el mapa">
<button type="button" class="fbtn" data-t="k" aria-pressed="true">Conceptos</button>
<button type="button" class="fbtn" data-t="a" aria-pressed="true">Fuentes</button>
<button type="button" class="fbtn" data-t="u" aria-pressed="true">Usuaria y contexto</button>
<button type="button" class="fbtn" id="reset">Limpiar selección</button>
</div>
<div class="mapa-lienzo"><div class="mapwrap"><svg id="gmap" viewBox="0 0 1500 1040" role="group" aria-label="Mapa de constructos, conceptos, fuentes, usuaria y contexto"></svg></div>
<div class="mapa-preview" id="detail" tabindex="-1" aria-live="polite"></div></div>
<ul class="leyenda" aria-label="Leyenda">
<li><span class="sw sw-c"></span>Constructo</li><li><span class="sw sw-k"></span>Concepto</li><li><span class="sw sw-a"></span>Fuente</li><li><span class="sw sw-g"></span>Concepto general</li><li><span class="sw sw-u"></span>Usuaria y contexto</li><li><span class="sw sw-v"></span>El vacío</li>
</ul>
<p class="meta solo-movil">En pantallas chicas el mapa se desplaza hacia el lado.</p>
<script>window.MAPA=${datos};window.RAIZ_MAPA=${JSON.stringify(raiz)};</script>
<script defer src="${raiz}assets/mapa.js?v=${VERSION_ARCH.mapa}"></script>`;
  escribir(url, pagina({ url, titulo: 'Mapa interactivo', label: 'Marco teórico', resumen: 'Los cuatro constructos forman un círculo vicioso. Selecciona un nodo para ver qué es y con qué se conecta.', estado: 'vigente', actualizado: '2026-11-18', cuerpo, rastro: [{ titulo: 'Marco teórico', url: 'marco-teorico/' }, { titulo: 'Mapa interactivo' }] }));
  INDICE.push({ tipo: 'pagina', titulo: 'Mapa interactivo', ctx: 'Marco teórico', texto: 'Círculo vicioso: constructos, conceptos, fuentes, usuaria y contexto conectados.', url });
}

// portada del marco teórico
{
  const url = 'marco-teorico/';
  const raiz = prefijo(url);
  const cuerpo = `<div class="band"><p class="label">Cómo leerlo</p><p class="big">Cuatro constructos que se alimentan entre sí: el diseño fabrica el hábito, el hábito desplaza el propósito y la falta de propósito deriva en uso problemático.</p><p>El malestar que deja el uso problemático vuelve a gatillar el chequeo. La usuaria y el contexto no son parte del círculo: son quién lo vive y dónde ocurre.</p></div>
<p class="ver-mas-fila"><a class="ver-mas" href="${raiz}marco-teorico/mapa-interactivo/">Ver el mapa</a></p>
<h2 id="constructos">Los cuatro constructos</h2>
<ul class="indice">${CONST.map((c) => filaIndice(`${raiz}${urlConstructo(c.id)}`, esc(c.id.toUpperCase() + ' ' + c.nombre), esc(c.definicion.split('. ')[0]) + '.', 'Vector ' + esc(c.vector.toLowerCase()))).join('')}</ul>
<h2 id="mas">Glosario y evidencia</h2>
<ul class="indice">${filaIndice(`${raiz}marco-teorico/conceptos/`, 'Glosario de conceptos', `${CONCEPTOS.length} conceptos con su definición, sus fuentes y los argumentos donde aparecen.`)}${filaIndice(`${raiz}marco-teorico/descripcion-de-la-investigacion/`, 'Descripción de la investigación', 'Lo que muestran los estudios sobre el gesto de revisar el celular.')}</ul>`;
  escribir(url, pagina({ url, titulo: 'Marco teórico', label: 'Capítulo 2', resumen: 'Los cuatro constructos del proyecto, sus conceptos y cómo se conectan.', estado: 'vigente', actualizado: '2026-11-18', cuerpo, titulos: [{ id: 'constructos', texto: 'Los cuatro constructos', nivel: 2 }, { id: 'mas', texto: 'Glosario y evidencia', nivel: 2 }], rastro: [{ titulo: 'Marco teórico' }], anterior: null, siguiente: ORDEN.find((o) => o.url === 'marco-teorico/mapa-interactivo/') }));
  paginasContenido.push({ url, datos: {} });
}

// 1c. marco metodológico: portada del capítulo (las cuatro páginas son Markdown en content/marco-metodologico/)
{
  const url = 'marco-metodologico/';
  const raiz = prefijo(url);
  const g = NAV.find((n) => n.url === url);
  const cuerpo = `<div class="band"><p class="label">Cómo leerlo</p><p class="big">Primero lo que enseñan las fuentes, después dónde estudiar el gesto, luego cómo se estudiará y, por último, lo que ya mostró la encuesta.</p></div>
<ul class="indice">${g.items.map((it) => { const p = paginasContenido.find((x) => x.url === it.url); return filaIndice(`${raiz}${it.url}`, esc(it.titulo), p ? p.datos.resumen : '', p && p.datos.estado ? (ESTADOS[p.datos.estado] || ESTADOS.vigente)[0] : ''); }).join('')}</ul>`;
  escribir(url, pagina({ url, titulo: 'Marco metodológico', label: 'Capítulo 3', resumen: 'Para quién, dónde y cómo se estudia el gesto de revisar el celular, y qué mostró la primera encuesta.', estado: 'en revisión', actualizado: '2026-12-14', cuerpo, rastro: [{ titulo: 'Marco metodológico' }], anterior: null, siguiente: null }));
  paginasContenido.push({ url, datos: {} });
  indexarSecciones(url, 'Marco metodológico', cuerpo, 'Lo que dicen las fuentes, contextos de estudio, plan de metodologías y encuesta inicial.');
}

// 2. índice de cada grupo (por ejemplo /planteamiento/)
for (const n of NAV.filter((x) => x.grupo && x.url && !x.proximamente)) {
  if (paginasContenido.some((p) => p.url === n.url)) continue;
  const raiz = prefijo(n.url);
  const tarjetas = n.items.map((it) => {
    const p = paginasContenido.find((x) => x.url === it.url);
    return `<a class="card" href="${raiz}${it.url}"><h3>${esc(it.titulo)}</h3>${p && p.datos.resumen ? `<p>${p.datos.resumen}</p>` : ''}${p ? `<p class="row">${chipsEstado(p.datos.estado, p.datos.actualizado)}</p>` : ''}</a>`;
  }).join('');
  escribir(n.url, pagina({ url: n.url, titulo: n.grupo, cuerpo: `<div class="grid g3">${tarjetas}</div>`, rastro: [{ titulo: n.grupo }], anterior: null, siguiente: ORDEN.find((o) => o.url === n.items[0].url) }));
}

// 3. biblioteca de fuentes
{
  const url = 'fuentes/';
  const raiz = prefijo(url);
  const filtroC = `<fieldset data-filtro="constructo"><legend>Constructo</legend><button type="button" class="fbtn" data-valor="">Todos</button>${Object.entries(CONSTRUCTOS).map(([k, v]) => `<button type="button" class="fbtn" data-valor="${k}">${esc(v.split(' ')[0])}<span class="sr"> ${esc(v.slice(3))}</span></button>`).join('')}</fieldset>`;
  const filtroR = `<fieldset data-filtro="rol"><legend>Rol</legend><button type="button" class="fbtn" data-valor="">Todos</button><button type="button" class="fbtn" data-valor="núcleo">Núcleo</button><button type="button" class="fbtn" data-valor="apoyo">Apoyo</button></fieldset>`;
  const tarjetas = FUENTES.map((f) => {
    const roles = Object.entries(f.roles).sort();
    const nCitas = CITAS.filter((c) => c.fuente === f.id).length;
    return `<article class="card ficha-fuente" data-item data-constructo="${roles.map((r) => r[0]).join(' ')}" data-roles="${roles.map((r) => r[0] + ':' + r[1]).join(' ')}">
<h3><a href="${raiz}fuentes/${f.id}/">${esc(f.corto)}</a></h3>
<p>${esc(f.titulo_base || sinTags(f.apa).split('. ')[0])}</p>
<p class="row">${roles.map(([c, r]) => `<span class="chip${r === 'núcleo' ? ' dk' : ''}">${esc(c.toUpperCase())} · ${r === 'núcleo' ? 'Núcleo' : 'Apoyo'}</span>`).join('')}</p>
<p class="meta">${nCitas} ${nCitas === 1 ? 'cita' : 'citas'}${f.verificacion.apa !== 'verificado' ? ' · APA por verificar' : ''}</p>
</article>`;
  }).join('\n');
  const cuerpo = `${comentario(`<p>Las 16 fuentes formales del proyecto. Cada una es núcleo (pilar) de un constructo y puede servir de apoyo en otros. El constructo núcleo sale de la carpeta Bibliografía/C1 a C4; los apoyos, de las referencias cruzadas de la página BASE.</p>`)}
<details class="filtros-caja" open><summary>Filtros</summary><div class="filtros">${filtroC}${filtroR}<p class="row"><span id="contador" class="estado-lista" role="status" aria-live="polite"></span><button type="button" class="fbtn" id="limpiar">Quitar filtros</button></p></div></details>
<div class="grid g2" data-filtrable>${tarjetas}</div>
<p class="vacio" id="sin-resultados" hidden>Ninguna fuente cumple esos filtros. Prueba con otro constructo o quita el filtro de rol.</p>`;
  escribir(url, pagina({ url, titulo: 'Biblioteca de fuentes', label: 'Fuentes', resumen: 'Filtra por constructo y por rol. Cada fuente tiene su ficha con APA, DOI y todas sus citas.', estado: 'vigente', actualizado: VERSION, cuerpo, rastro: [{ titulo: 'Fuentes' }, { titulo: 'Biblioteca' }] }));
}

// 4. ficha de cada fuente
FUENTES.forEach((f, i) => {
  const url = `fuentes/${f.id}/`;
  const raiz = prefijo(url);
  const citas = CITAS.filter((c) => c.fuente === f.id);
  const claves = citas.filter((c) => c.tipo === 'clave');
  const extractos = citas.filter((c) => c.tipo === 'extracto');
  const conceptos = CONCEPTOS.filter((k) => k.fuentes.includes(f.id));
  const roles = Object.entries(f.roles).sort();
  const porVerificar = citas.filter((c) => c.pagina_estado !== 'verificada').length;
  const titulos = [{ id: 'referencia', texto: 'Referencia', nivel: 2 }, { id: 'resumen', texto: 'Resumen', nivel: 2 }];
  if (conceptos.length) titulos.push({ id: 'conceptos', texto: 'Conceptos que sustenta', nivel: 2 });
  if (claves.length) titulos.push({ id: 'citas-clave', texto: 'Citas clave', nivel: 2 });
  if (extractos.length) titulos.push({ id: 'extractos', texto: 'Extractos seleccionados', nivel: 2 });
  const notaVerif = [];
  if (f.nota_apa) notaVerif.push(esc(f.nota_apa));
  else if (f.verificacion.apa !== 'verificado') notaVerif.push('APA por verificar.');
  if (f.verificacion.doi === 'sin PDF') notaVerif.push('No hay PDF: es un sitio web.');
  const cuerpo = `<h2 id="referencia">Referencia</h2>
<div class="apa-bloque">${f.apa.replace(/(https:\/\/doi\.org\/\S+|https:\/\/[^\s<]+)/, '<a href="$1">$1</a>')}</div>
<dl class="datos">
<dt>Tipo</dt><dd>${esc(f.tipo[0].toUpperCase() + f.tipo.slice(1))}</dd>
<dt>Constructos</dt><dd class="row">${roles.map(([c, r]) => `<a class="chip${r === 'núcleo' ? ' dk' : ''}" href="${raiz}marco-teorico/${SLUG_C[c]}/">${esc(CONSTRUCTOS[c])} · ${r === 'núcleo' ? 'Núcleo' : 'Apoyo'}</a>`).join('')}</dd>
<dt>DOI o enlace</dt><dd>${f.doi ? `<a href="${f.doi}">${esc(f.doi)}</a> <span class="meta">(${f.verificacion.doi === 'verificado' ? 'verificado contra el PDF' : esc(f.verificacion.doi)})</span>` : f.tipo === 'web' ? '<a href="https://deceptive.design/types/">https://deceptive.design/types/</a>' : '<span class="pv">por verificar</span>'}</dd>
<dt>APA</dt><dd>${f.verificacion.apa === 'verificado' ? 'Verificada' : '<span class="pv">Por verificar</span>'}</dd>
${f.pdf_local ? `<dt>PDF local</dt><dd><code>docs/${esc(f.pdf_local)}</code><br><span class="meta">Solo en tu computador: los PDF no se suben al repositorio. Con el PDF en esa carpeta, el enlace «PDF» de cada cita lo abre en su página.</span></dd>` : ''}
<dt>Citas</dt><dd>${citas.length} en total${porVerificar ? `, ${porVerificar} con página por verificar` : ', todas con página verificada'}. <a href="${raiz}fuentes/citas/?fuente=${f.id}">Verlas en el buscador de citas</a></dd>
</dl>
${notaVerif.length ? comentario(notaVerif.join(' ')) : ''}
<h2 id="resumen">Resumen</h2>
<p>${esc(f.resumen || '')}</p>
${conceptos.length ? `<h2 id="conceptos">Conceptos que sustenta</h2><div class="grid g2">${conceptos.map((k) => `<a class="card enlace" href="${raiz}marco-teorico/conceptos/${k.id}/"><p class="label">${esc(k.constructo ? CONSTRUCTOS[k.constructo] : 'Concepto general')}</p><h3>${esc(k.nombre)}</h3><p>${esc(k.definicion)}</p><p class="meta">${esc(k.fuentes_texto)}</p></a>`).join('')}</div>` : ''}
${claves.length ? `<h2 id="citas-clave">Citas clave</h2><p>Las que usa la página BASE para sostener cada constructo, con la razón de por qué importan.</p>${claves.map((c) => bloqueCita(c, raiz, { sinFuente: true })).join('\n')}` : ''}
${extractos.length ? `<h2 id="extractos">Extractos seleccionados</h2><p>Los pasajes guardados en el archivo de citas de esta fuente, en el orden del archivo.</p>${extractos.map((c) => bloqueCita(c, raiz, { sinFuente: true })).join('\n')}` : ''}
${!claves.length && !extractos.length ? '<p class="vacio">Todavía no hay citas guardadas para esta fuente.</p>' : ''}`;
  const ant = FUENTES[i - 1] ? { titulo: FUENTES[i - 1].corto, url: `fuentes/${FUENTES[i - 1].id}/` } : { titulo: 'Biblioteca de fuentes', url: 'fuentes/' };
  const sig = FUENTES[i + 1] ? { titulo: FUENTES[i + 1].corto, url: `fuentes/${FUENTES[i + 1].id}/` } : { titulo: 'Citas', url: 'fuentes/citas/' };
  escribir(url, pagina({ url, titulo: f.corto, label: 'Fuente', resumen: esc(f.titulo_base || ''), estado: f.verificacion.apa === 'verificado' && !porVerificar ? 'vigente' : 'en revisión', actualizado: VERSION, cuerpo, titulos, rastro: [{ titulo: 'Fuentes' }, { titulo: 'Biblioteca', url: 'fuentes/' }, { titulo: f.corto }], anterior: ant, siguiente: sig }));
  INDICE.push({ tipo: 'fuente', titulo: `${f.corto}`, texto: sinTags(f.apa) + ' ' + (f.resumen || '') + ' ' + conceptos.map((k) => k.nombre).join(', '), url });
  citas.forEach((c) => INDICE.push({ tipo: 'cita', titulo: `${f.corto}, ${c.pagina || 'página por verificar'}`, texto: c.texto + (c.nota ? ' ' + c.nota : ''), url: `${url}#cita-${c.id}` }));
});

// 5. citas (listado filtrable)
{
  const url = 'fuentes/citas/';
  const raiz = prefijo(url);
  const opciones = FUENTES.map((f) => `<option value="${f.id}">${esc(f.corto)}</option>`).join('');
  const filtros = `<details class="filtros-caja" open><summary>Buscar y filtrar</summary><div class="filtros">
<div class="campos"><div class="campo"><label for="q-citas">Buscar en el texto</label><input type="search" id="q-citas" placeholder="Por ejemplo: habit, control, regret"></div>
<div class="campo"><label for="f-fuente">Fuente</label><select id="f-fuente" data-filtro-sel="fuente"><option value="">Todas las fuentes</option>${opciones}</select></div></div>
<fieldset data-filtro="constructo"><legend>Constructo</legend><button type="button" class="fbtn" data-valor="">Todos</button>${Object.entries(CONSTRUCTOS).map(([k, v]) => `<button type="button" class="fbtn" data-valor="${k}">${esc(v.split(' ')[0])}<span class="sr"> ${esc(v.slice(3))}</span></button>`).join('')}</fieldset>
<fieldset data-filtro="tipo"><legend>Tipo</legend><button type="button" class="fbtn" data-valor="">Todas</button><button type="button" class="fbtn" data-valor="clave">Citas clave</button><button type="button" class="fbtn" data-valor="extracto">Extractos</button></fieldset>
<fieldset data-filtro="estado"><legend>Página</legend><button type="button" class="fbtn" data-valor="">Todas</button><button type="button" class="fbtn" data-valor="verificada">Verificada</button><button type="button" class="fbtn" data-valor="por-verificar">Por verificar</button></fieldset>
<p class="row"><span id="contador" class="estado-lista" role="status" aria-live="polite"></span><button type="button" class="fbtn" id="limpiar">Quitar filtros</button></p>
</div></details>`;
  const orden = [...CITAS].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'clave' ? -1 : 1) || F[a.fuente].corto.localeCompare(F[b.fuente].corto, 'es'));
  const cuerpo = `${comentario(`<p>Las citas van en inglés, tal como están en la fuente. Las <strong>citas clave</strong> vienen de la página BASE; los <strong>extractos</strong>, de los archivos Citas-* de cada fuente. Cada página se comprobó buscando el texto en el PDF. En Anderson y Wood, Flayelle et al. y Mostyn Sullivan y George se calculó contando desde la primera página del artículo, porque el PDF no trae la paginación impresa.</p>`)}
${filtros}
<div data-filtrable>${orden.map((c) => bloqueCita(c, raiz)).join('\n')}</div>
<p class="vacio" id="sin-resultados" hidden>Ninguna cita cumple esos filtros. Prueba con otra palabra o quita algún filtro.</p>`;
  escribir(url, pagina({ url, titulo: 'Citas', label: 'Fuentes', resumen: `${CITAS.length} citas de las 16 fuentes. Busca por palabra y filtra por fuente, constructo, tipo y estado de la página.`, estado: 'vigente', actualizado: VERSION, cuerpo, rastro: [{ titulo: 'Fuentes' }, { titulo: 'Citas' }] }));
}

// 6. registro de cambios
{
  const url = 'registro-de-cambios/';
  const titulos = CAMBIOS.map((c) => ({ id: c.fecha, texto: fecha(c.fecha), nivel: 2 }));
  const cuerpo = CAMBIOS.map((c) => `<h2 id="${c.fecha}">${fecha(c.fecha)}</h2><div class="card"><h3>${esc(c.titulo)}</h3><ul>${c.cambios.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('\n');
  escribir(url, pagina({ url, titulo: 'Registro de cambios', label: 'Historial', resumen: 'Cada cambio de contenido, con su fecha. El más reciente va primero.', actualizado: CAMBIOS[0].fecha, estado: 'vigente', cuerpo: `<div class="contenido">${cuerpo}</div>`, titulos, rastro: [{ titulo: 'Registro de cambios' }] }));
  indexarSecciones(url, 'Registro de cambios', cuerpo);
}

// 6b. portada con índice de capítulos
{
  const ESTADO_GEN = { 'marco-teorico/': 'vigente', 'marco-metodologico/': 'en revisión', 'fuentes/': 'vigente' };
  const estadoDe = (u) => (paginasContenido.find((p) => p.url === u) || {}).datos?.estado || ESTADO_GEN[u] || 'pendiente';
  const raiz = './';
  const indice = `<ol class="indice-capitulos">${NAV.filter((n) => n.n).map((n) => {
    const e = ESTADOS[estadoDe(n.url)] || ESTADOS.pendiente;
    return `<li><a href="${raiz}${n.url}"><span class="ncap">${n.n}</span><span class="cap-tit">${esc(n.grupo || n.titulo)}</span><span class="cap-desc">${esc(n.desc || '')}</span><span class="chip ${e[1]}">${e[0]}</span></a></li>`;
  }).join('')}</ol>`;
  const { html } = markdown(portada.cuerpo, raiz);
  const cuerpo = `<div class="contenido portada-pag">${html.replace(/<p>\s*\[\[indice\]\]\s*<\/p>/, indice)}</div>`;
  escribir('', pagina({ url: '', titulo: portada.datos.titulo, cuerpo, sinCabecera: true, descripcion: portada.datos.descripcion }));
  indexarSecciones('', 'Portada', html, portada.datos.descripcion);
}

// 6c. direcciones antiguas: redirigen a la nueva ubicación
{
  const MOV = { 'planteamiento/': 'introduccion/', 'planteamiento/antecedentes-y-problema/': 'marco-teorico/descripcion-de-la-investigacion/', 'planteamiento/pregunta-y-objetivos/': 'introduccion/', 'planteamiento/usuaria-y-contexto/': 'marco-metodologico/lo-que-dicen-las-fuentes/#parametros-de-la-investigacion', 'metodologia/': 'marco-metodologico/', 'marco-teorico/el-vacio/': 'oportunidad/', 'pendientes/': 'organizacion/' };
  for (const [de, a] of Object.entries(MOV)) {
    const r = prefijo(de) + a;
    escribir(de, `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${r}"><link rel="canonical" href="${r}"><title>Esta página se movió</title></head><body><p>Esta página se movió. <a href="${r}">Ir a la nueva ubicación</a>.</p></body></html>`);
  }
}

// 7. página 404 (rutas absolutas para que funcione en cualquier profundidad en GitHub Pages)
{
  let html = pagina({ url: '404.html', titulo: 'Página no encontrada', label: 'Error 404', resumen: 'Esta dirección no existe o cambió de nombre.', cuerpo: '<div class="grid g3"><a class="card" href="./"><h3>Ir al inicio</h3><p>Volver a la portada del proyecto.</p></a><a class="card" href="./fuentes/"><h3>Biblioteca de fuentes</h3><p>Las 16 fuentes con su ficha.</p></a><a class="card" href="./fuentes/citas/"><h3>Citas</h3><p>Buscar una cita por palabra o fuente.</p></a></div><p style="margin-top:24px">También puedes buscar con <kbd>Ctrl K</kbd>.</p>', anterior: null, siguiente: null });
  html = html.replace('data-raiz="./"', 'data-raiz="/dependencia-celular/"').replace(/(href|src)="\.\//g, '$1="/dependencia-celular/');
  escribir('404.html', html);
}

// 7b. símbolos de estado en la barra lateral: un símbolo por página y, en cada capítulo, el resumen de sus páginas
function marcarEstadosEnBarra() {
  const urlsGrupo = Object.fromEntries(NAV.filter((n) => n.grupo).map((n) => [n.id, (n.items || []).filter((i) => i.url !== undefined).map((i) => i.url)]));
  const nivelGrupo = (id) => {
    const ns = urlsGrupo[id].map((u) => ESTADO_URL[u]).filter(Boolean).map((e) => NIVEL[e]);
    if (!ns.length) return null;
    return ns.every((x) => x === 'hecho') ? 'hecho' : ns.every((x) => x === 'falta') ? 'falta' : 'medias';
  };
  const recorrer = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const ruta = path.join(dir, f.name);
      if (f.isDirectory()) { recorrer(ruta); continue; }
      if (!f.name.endsWith('.html')) continue;
      let h = fs.readFileSync(ruta, 'utf8');
      const nuevo = h
        .replace(/<!--st:([^>]*?)-->/g, (_, u) => (ESTADO_URL[u] ? simbolo(NIVEL[ESTADO_URL[u]]) : ''))
        .replace(/<!--sg:([\w-]+)-->/g, (_, id) => (nivelGrupo(id) ? simbolo(nivelGrupo(id)) : ''));
      if (nuevo !== h) fs.writeFileSync(ruta, nuevo);
    }
  };
  recorrer(SALIDA);
}
marcarEstadosEnBarra();

// 8. índice de búsqueda
fs.writeFileSync(path.join(SALIDA, 'assets', 'indice-busqueda.js'), 'window.INDICE_BUSQUEDA=' + JSON.stringify(INDICE) + ';\n');

console.log(`Listo: ${paginasContenido.length} páginas de contenido, ${FUENTES.length} fuentes, ${CITAS.length} citas, ${INDICE.length} entradas en el buscador.`);
