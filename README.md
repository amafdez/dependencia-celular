# Dependencia celular

Sitio navegable del proyecto de título "Dependencia celular" (Diseño, UDD). Reúne el planteamiento, el marco teórico, las fuentes y las citas, conectados entre sí y con buscador.

El contenido vive separado del código:

```
content/      Páginas de texto en Markdown (una por archivo)
data/         Fuentes, citas, constructos, conceptos, mapa, metodología, pendientes, menú y registro de cambios (JSON)
assets/       estilos.css (tokens y componentes), app.js (menú, buscador, filtros) y mapa.js (mapa interactivo)
build/        build.js: genera el sitio
docs/         El sitio generado. Es lo que publica GitHub Pages. No se edita a mano.
legacy/       La página BASE anterior, como respaldo (ya no se publica)
docs/fuentes-pdf/  Tus PDF, solo en tu computador (está en .gitignore)
```

## Editar contenido

**Una página de texto.** Abre el archivo en `content/`. Arriba tiene un encabezado:

```
---
titulo: Pregunta y objetivos
label: Planteamiento
resumen: Una o dos frases que aparecen bajo el título.
estado: en revisión        (vigente, en revisión, pendiente o borrador)
actualizado: 2026-12-02
---
```

Debajo va el texto en Markdown. Los títulos `##` y `###` arman solos la tabla "En esta página". Atajos que puedes usar dentro del texto:

- `[[fuente:panova-carbonell-2018]]` enlaza a la ficha de la fuente.
- `[[cita:dekker-2025-01]]` (sola en su línea) muestra la cita con su página y enlace.
- `[[estado:en revisión|2026-10-21]]` muestra el chip de estado y fecha de una sección.
- `[[pv]]` marca algo como por verificar.
- Los enlaces internos se escriben desde la raíz: `[texto](/fuentes/citas/)`.

**Una fuente o una cita.** Edita `data/fuentes.json` o `data/citas.json`. Cada cita tiene un `id` fijo (por ejemplo `koban-2026-03`): no lo cambies, porque es su URL. Para una cita nueva usa el siguiente número libre de esa fuente.

**Marco teórico.** Cada constructo está en `data/constructos.json` y cada concepto en `data/conceptos.json`. En los argumentos, un término marcado con `<span class="t">...</span>` se enlaza solo a su concepto si el nombre coincide. Los nodos y flechas del mapa están en `data/mapa.json`.

**Pendientes.** Edita `data/pendientes.json`. Estados posibles: por hacer, en curso, hecho, en pausa, descartado. Si una tarea tiene `inicio` y `fin` (formato 2026-12-15), aparece en la línea de tiempo.

**Registro de cambios.** Cada vez que cambies contenido, agrega una entrada al inicio de `data/cambios.json` con la fecha.

## Regenerar el sitio

Necesitas Node 18 o más nuevo.

```
npm install        (solo la primera vez)
npm run build      genera docs/
npm run serve      abre el sitio en http://localhost:8000
```

## Publicar

GitHub Pages publica desde la rama `main`. Lo ideal es que la carpeta sea `/docs` (Settings > Pages > Deploy from a branch > main, /docs): así el sitio queda en la raíz de la dirección. Si la carpeta es `/ (root)`, el `index.html` de la raíz redirige a `docs/` y el sitio igual funciona. Después de editar: `npm run build`, commit de los cambios (incluida `docs/`) y push a `main`.

El sitio lleva `noindex` y `robots.txt` para que los buscadores no lo indexen. Mientras el repositorio sea público, cualquiera con el enlace puede verlo.

## PDF de las fuentes

Copia tus PDF a `docs/fuentes-pdf/` con la misma estructura de `Bibliografía/` (C1 a C4). Esa carpeta no se sube al repositorio y `npm run build` no la borra. Con `npm run serve`, el enlace «PDF» de cada cita abre tu copia en la página exacta. En el sitio publicado ese enlace no aparece; queda «En línea», que abre el artículo y resalta la frase cuando la revista muestra el texto completo.
