// Genera el sitio en docs/ a partir de content/ (Markdown) y data/ (JSON).
// Uso: npm run build
'use strict';
const fs = require('fs');
const path = require('path');
const { Marked } = require('marked');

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
  return `<span class="chip ${e[1]}">${e[0]}</span>` + (actualizado ? `<span class="chip claro"><span class="sr">Actualizado el </span>${fecha(actualizado)}</span>` : '');
}
function enlaceFuente(id, raiz, texto) {
  const f = F[id];
  if (!f) throw new Error('Fuente desconocida: ' + id);
  return `<a href="${raiz}fuentes/${id}/">${esc(texto || f.corto)}</a>`;
}
function chipConstructo(c) { return `<span class="chip">${esc(CONSTRUCTOS[c])}</span>`; }
function paginaCita(c) {
  if (!c.pagina) return '<span class="pv">Página por verificar</span>';
  if (c.pagina_estado !== 'verificada') return `${esc(c.pagina)} <span class="pv">(por verificar)</span>`;
  return c.pagina_metodo === 'contada' ? `<span title="Página calculada contando desde la primera página del PDF">${esc(c.pagina)}</span>` : esc(c.pagina);
}
function bloqueCita(c, raiz, opciones = {}) {
  const larga = c.texto.length > 520;
  const fuente = F[c.fuente];
  const voz = c.voz === 'participante' ? ' <span class="meta">(voz de participante)</span>' : '';
  return `<figure class="cita${c.tipo === 'clave' ? ' clave' : ''}${larga ? ' larga' : ''}" id="cita-${c.id}" data-item data-fuente="${c.fuente}" data-constructo="${c.constructos.join(' ')}" data-tipo="${c.tipo}" data-estado="${c.pagina_estado === 'verificada' ? 'verificada' : 'por-verificar'}">
<blockquote lang="en"><p>${esc(c.texto)}</p></blockquote>
<figcaption class="pie">${opciones.sinFuente ? '' : enlaceFuente(c.fuente, raiz) + ' · '}<span>${paginaCita(c)}</span>${voz}
<span class="row">${c.tipo === 'clave' ? '<span class="chip pl">Cita clave</span>' : ''}${c.constructos.map(chipConstructo).join('')}</span>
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
  const html = atajos(marked.parse(cuerpo), raiz);
  return { html, titulos };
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

function barraLateral(url, raiz) {
  let h = '<ul class="nav">';
  for (const n of NAV) {
    if (n.sep) { h += '<li aria-hidden="true"><div class="sep"></div></li>'; continue; }
    if (n.grupo) {
      const activo = (n.items || []).some((it) => it.url !== undefined && (url === it.url || (it.url !== '' && url.startsWith(it.url) && it.url !== 'fuentes/'))) || (n.url && url === n.url) || (n.id === 'fuentes' && url.startsWith('fuentes/'));
      h += `<li><button type="button" class="grupo-btn${activo ? ' activo' : ''}" aria-expanded="false" aria-controls="g-${n.id}">${esc(n.grupo)}${n.proximamente ? '<small>Etapa 3</small>' : ''}${FLECHA}</button><ul id="g-${n.id}">`;
      for (const it of n.items) {
        if (it.url === undefined) { h += `<li><span class="prox">${esc(it.titulo)}</span></li>`; continue; }
        const actual = url === it.url || (it.url === 'fuentes/' && /^fuentes\/(?!citas\/)[\w-]+\/$/.test(url));
        h += `<li><a href="${raiz}${it.url}"${actual ? ' aria-current="page"' : ''}>${esc(it.titulo)}</a></li>`;
      }
      h += '</ul></li>';
    } else if (n.proximamente) {
      h += `<li><span class="prox">${esc(n.titulo)}<small>Etapa 3</small></span></li>`;
    } else {
      h += `<li><a href="${raiz}${n.url}"${url === n.url ? ' aria-current="page"' : ''}>${esc(n.titulo)}</a></li>`;
    }
  }
  return h + '</ul>';
}

function migas(lista, raiz) {
  if (!lista || !lista.length) return '';
  const partes = [{ titulo: 'Inicio', url: '' }, ...lista];
  return `<nav class="migas" aria-label="Ruta"><ol>${partes.map((p, i) => i === partes.length - 1 ? `<li><span aria-current="page">${esc(p.titulo)}</span></li>` : p.url !== undefined ? `<li><a href="${raiz}${p.url}">${esc(p.titulo)}</a></li>` : `<li>${esc(p.titulo)}</li>`).join('')}</ol></nav>`;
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

// ---------- layout ----------
function pagina({ url, titulo, label, resumen, estado, actualizado, cuerpo, titulos = [], rastro, anterior, siguiente, descripcion, sinCabecera }) {
  const raiz = prefijo(url);
  let [ant, sig] = vecinos(url);
  if (anterior !== undefined) ant = anterior;
  if (siguiente !== undefined) sig = siguiente;
  const toc = tablaContenidos(titulos);
  const cabecera = sinCabecera ? '' : `<header class="cabecera">${label ? `<p class="label">${esc(label)}</p>` : ''}<h1>${esc(titulo)}</h1>${resumen ? `<p class="resumen">${resumen}</p>` : ''}${estado || actualizado ? `<p class="row">${chipsEstado(estado, actualizado)}</p>` : ''}</header>`;
  return `<!DOCTYPE html>
<html lang="es" data-raiz="${raiz}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="${esc(descripcion || sinTags(resumen || '') || 'Proyecto de título Dependencia celular')}">
<title>${esc(titulo)} · Dependencia celular</title>
<link rel="stylesheet" href="${raiz}assets/estilos.css">
<script defer src="${raiz}assets/app.js"></script>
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
<main id="contenido" tabindex="-1" class="${toc ? 'con-toc' : ''}">
${migas(rastro, raiz)}
${cabecera}
${toc}
<div class="principal">${cuerpo}</div>
${pasos(ant, sig, raiz)}
<footer class="pie-sitio"><span>Dependencia celular · Proyecto de título de Diseño, Universidad del Desarrollo, Santiago</span><span>Versión inicial ${fecha(VERSION)}</span><a href="${raiz}registro-de-cambios/">Registro de cambios</a></footer>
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
for (const f of ['estilos.css', 'app.js']) fs.copyFileSync(path.join(RAIZ, 'assets', f), path.join(SALIDA, 'assets', f));
fs.writeFileSync(path.join(SALIDA, '.nojekyll'), '');
fs.writeFileSync(path.join(SALIDA, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
// página BASE anterior, mientras se migra
fs.mkdirSync(path.join(SALIDA, 'base'), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'legacy', 'base.html'), path.join(SALIDA, 'base', 'index.html'));

// 1. páginas de contenido (Markdown)
function recorrer(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? recorrer(path.join(dir, d.name)) : d.name.endsWith('.md') ? [path.join(dir, d.name)] : []);
}
const grupoDe = (url) => NAV.find((n) => n.items && n.items.some((it) => it.url === url));
const paginasContenido = [];
for (const archivo of recorrer(path.join(RAIZ, 'content'))) {
  const rel = path.relative(path.join(RAIZ, 'content'), archivo).replace(/\\/g, '/');
  const url = rel === 'inicio.md' ? '' : rel.replace(/(index)?\.md$/, '').replace(/([^/])$/, '$1/');
  const { datos, cuerpo } = frontMatter(fs.readFileSync(archivo, 'utf8'));
  const raiz = prefijo(url);
  const { html, titulos } = markdown(cuerpo, raiz);
  const g = grupoDe(url);
  const rastro = url === '' ? null : g ? [{ titulo: g.grupo, url: g.url }, { titulo: datos.titulo }] : [{ titulo: datos.titulo }];
  paginasContenido.push({ url, datos });
  escribir(url, pagina({ url, titulo: datos.titulo, label: datos.label, resumen: datos.resumen, estado: datos.estado, actualizado: datos.actualizado, cuerpo: `<div class="contenido">${html}</div>`, titulos: datos.toc === 'no' ? [] : titulos, rastro, sinCabecera: datos.cabecera === 'no', descripcion: datos.descripcion }));
  indexarSecciones(url, datos.titulo, html, datos.resumen);
}

// 2. índice de cada grupo (por ejemplo /planteamiento/)
for (const n of NAV.filter((x) => x.grupo && x.url && !x.proximamente)) {
  if (paginasContenido.some((p) => p.url === n.url)) continue;
  const raiz = prefijo(n.url);
  const tarjetas = n.items.map((it) => {
    const p = paginasContenido.find((x) => x.url === it.url);
    return `<a class="card" href="${raiz}${it.url}"><h3>${esc(it.titulo)}</h3>${p && p.datos.resumen ? `<p>${p.datos.resumen}</p>` : ''}${p ? `<p class="row">${chipsEstado(p.datos.estado, p.datos.actualizado)}</p>` : ''}</a>`;
  }).join('');
  escribir(n.url, pagina({ url: n.url, titulo: n.grupo, label: 'Sección', cuerpo: `<div class="grid g3">${tarjetas}</div>`, rastro: [{ titulo: n.grupo }], anterior: null, siguiente: ORDEN.find((o) => o.url === n.items[0].url) }));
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
  const cuerpo = `<div class="note"><p>Las 16 fuentes formales del proyecto. Cada una es núcleo (pilar) de un constructo y puede servir de apoyo en otros. El constructo núcleo sale de la carpeta Bibliografía/C1 a C4; los apoyos, de las referencias cruzadas de la página BASE.</p></div>
<div class="filtros">${filtroC}${filtroR}<p class="row"><span id="contador" class="estado-lista" role="status" aria-live="polite"></span><button type="button" class="fbtn" id="limpiar">Quitar filtros</button></p></div>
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
<dt>Constructos</dt><dd class="row">${roles.map(([c, r]) => `<span class="chip${r === 'núcleo' ? ' dk' : ''}">${esc(CONSTRUCTOS[c])} · ${r === 'núcleo' ? 'Núcleo' : 'Apoyo'}</span>`).join('')}</dd>
<dt>DOI o enlace</dt><dd>${f.doi ? `<a href="${f.doi}">${esc(f.doi)}</a> <span class="meta">(${f.verificacion.doi === 'verificado' ? 'verificado contra el PDF' : esc(f.verificacion.doi)})</span>` : f.tipo === 'web' ? '<a href="https://deceptive.design/types/">https://deceptive.design/types/</a>' : '<span class="pv">por verificar</span>'}</dd>
<dt>APA</dt><dd>${f.verificacion.apa === 'verificado' ? 'Verificada' : '<span class="pv">Por verificar</span>'}</dd>
${f.pdf_local ? `<dt>PDF local</dt><dd><code>docs/${esc(f.pdf_local)}</code><br><span class="meta">Solo en tu computador: los PDF no se suben al repositorio. Con el PDF en esa carpeta, el enlace «PDF» de cada cita lo abre en su página.</span></dd>` : ''}
<dt>Citas</dt><dd>${citas.length} en total${porVerificar ? `, ${porVerificar} con página por verificar` : ', todas con página verificada'}. <a href="${raiz}fuentes/citas/?fuente=${f.id}">Verlas en el buscador de citas</a></dd>
</dl>
${notaVerif.length ? `<div class="note"><p>${notaVerif.join(' ')}</p></div>` : ''}
<h2 id="resumen">Resumen</h2>
<p>${esc(f.resumen || '')}</p>
${conceptos.length ? `<h2 id="conceptos">Conceptos que sustenta</h2><div class="grid g2">${conceptos.map((k) => `<div class="card"><p class="label">${esc(CONSTRUCTOS[k.constructo])}</p><h3>${esc(k.nombre)}</h3><p>${esc(k.definicion)}</p><p class="meta">${esc(k.fuentes_texto)}</p></div>`).join('')}</div>` : ''}
${claves.length ? `<h2 id="citas-clave">Citas clave</h2><p>Las que usa la página BASE para sostener cada constructo, con la razón de por qué importan.</p>${claves.map((c) => bloqueCita(c, raiz, { sinFuente: true })).join('\n')}` : ''}
${extractos.length ? `<h2 id="extractos">Extractos seleccionados</h2><p>Los pasajes que guardaste en el archivo de citas de esta fuente, en el orden del archivo.</p>${extractos.map((c) => bloqueCita(c, raiz, { sinFuente: true })).join('\n')}` : ''}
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
  const filtros = `<div class="filtros">
<div class="campos"><div class="campo"><label for="q-citas">Buscar en el texto</label><input type="search" id="q-citas" placeholder="Por ejemplo: habit, control, regret"></div>
<div class="campo"><label for="f-fuente">Fuente</label><select id="f-fuente" data-filtro-sel="fuente"><option value="">Todas las fuentes</option>${opciones}</select></div></div>
<fieldset data-filtro="constructo"><legend>Constructo</legend><button type="button" class="fbtn" data-valor="">Todos</button>${Object.entries(CONSTRUCTOS).map(([k, v]) => `<button type="button" class="fbtn" data-valor="${k}">${esc(v.split(' ')[0])}<span class="sr"> ${esc(v.slice(3))}</span></button>`).join('')}</fieldset>
<fieldset data-filtro="tipo"><legend>Tipo</legend><button type="button" class="fbtn" data-valor="">Todas</button><button type="button" class="fbtn" data-valor="clave">Citas clave</button><button type="button" class="fbtn" data-valor="extracto">Extractos</button></fieldset>
<fieldset data-filtro="estado"><legend>Página</legend><button type="button" class="fbtn" data-valor="">Todas</button><button type="button" class="fbtn" data-valor="verificada">Verificada</button><button type="button" class="fbtn" data-valor="por-verificar">Por verificar</button></fieldset>
<p class="row"><span id="contador" class="estado-lista" role="status" aria-live="polite"></span><button type="button" class="fbtn" id="limpiar">Quitar filtros</button></p>
</div>`;
  const orden = [...CITAS].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'clave' ? -1 : 1) || F[a.fuente].corto.localeCompare(F[b.fuente].corto, 'es'));
  const cuerpo = `<div class="note"><p>Las citas van en inglés, tal como están en la fuente. Las <strong>citas clave</strong> vienen de la página BASE; los <strong>extractos</strong>, de tus archivos Citas-*. El número de página se comprobó buscando el texto en el PDF; si no calzó, dice «por verificar».</p></div>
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

// 7. página 404 (rutas absolutas para que funcione en cualquier profundidad en GitHub Pages)
{
  let html = pagina({ url: '404.html', titulo: 'Página no encontrada', label: 'Error 404', resumen: 'Esta dirección no existe o cambió de nombre.', cuerpo: '<div class="grid g3"><a class="card" href="./"><h3>Ir al inicio</h3><p>Volver a la portada del proyecto.</p></a><a class="card" href="./fuentes/"><h3>Biblioteca de fuentes</h3><p>Las 16 fuentes con su ficha.</p></a><a class="card" href="./fuentes/citas/"><h3>Citas</h3><p>Buscar una cita por palabra o fuente.</p></a></div><p style="margin-top:24px">También puedes buscar con <kbd>Ctrl K</kbd>.</p>', anterior: null, siguiente: null });
  html = html.replace('data-raiz="./"', 'data-raiz="/dependencia-celular/"').replace(/(href|src)="\.\//g, '$1="/dependencia-celular/');
  escribir('404.html', html);
}

// 8. índice de búsqueda
fs.writeFileSync(path.join(SALIDA, 'assets', 'indice-busqueda.js'), 'window.INDICE_BUSQUEDA=' + JSON.stringify(INDICE) + ';\n');

console.log(`Listo: ${paginasContenido.length} páginas de contenido, ${FUENTES.length} fuentes, ${CITAS.length} citas, ${INDICE.length} entradas en el buscador.`);
