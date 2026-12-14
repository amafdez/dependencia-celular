# Sistema de diseño

Todo el estilo vive en `assets/estilos.css`, en una sola capa. Los valores salen de los tokens de `:root`; no se escriben números sueltos.

## Tipografía

Dos familias, nada más:

- **Interfaz y títulos:** Arial (`--font-ui`).
- **Prosa:** Literata (`--font-lectura`), cargada desde Google Fonts.

| Rol | Token | Escritorio | Móvil | Familia |
|---|---|---|---|---|
| Título de portada | `--t-portada` | 48 a 88 px | 48 px | UI |
| Título de página (h1) | `--t-h1` | 44 | 32 | UI |
| Sección (h2) | `--t-h2` | 30 | 25 | UI |
| Subsección (h3) | `--t-h3` | 21 | 19 | UI |
| Título de tarjeta (h4) | `--t-h4` | 17 | 17 | UI |
| Frase destacada | `--t-frase` | 26 | 21 | Lectura |
| Bajada bajo el título | `--t-bajada` | 21 | 19 | Lectura |
| Prosa | `--t-cuerpo` | 18 | 17 | Lectura |
| Prosa secundaria | `--t-cuerpo-2` | 16 | 16 | Lectura |
| Interfaz (migas, meta, botones, rótulos) | `--t-ui` | 14 | 14 | UI |
| Mínimo (chips, tablas, kbd) | `--t-ui-2` | 13 | 13 | UI |

Pesos: 400 texto, 600 énfasis de interfaz, 700 títulos y números. Sin mayúsculas sostenidas.

## Espaciado

Base 4: `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 16, `--s5` 24, `--s6` 32, `--s7` 48, `--s8` 64, `--s9` 96.

## Radios

- `--r-sm` 6 px: código, teclas, ítems de menú.
- `--r` 12 px: todo contenedor (tarjetas, tablas, figuras, buscador).
- `--r-pill`: todo control (botones, chips, campos, filtros).

## Reglas de lectura

Destacados, definiciones, citas y notas usan la misma regla a la izquierda (`--regla`, 3 px). Acento para lo importante, gris para lo secundario.

## Piezas de página

- **Fecha y estado:** arriba a la derecha de la cabecera. "Vigente" no se muestra; "En revisión" y "Pendiente" sí, en texto.
- **Autores citados:** itálica subrayada en `--autor` (azul claro), para no competir con el acento.
- **Citas:** atribución en APA, `(Autor, año, p. x)`.
- **Comentarios de trabajo** (`comentario()` en build, `[[comentario:texto]]` en Markdown): burbuja gris con avatar. En pantallas anchas se van al margen derecho cuando tienen prosa al lado.
- **Ver más:** enlace pequeño al final de la sección, en vez de botones "Abrir...".
- **Palabras clave:** etiquetas desplegables (`[[clave:id|texto]]`) que muestran la definición.
- **Imagen pendiente** (`[[imagen:concepto]]`): caja 3:2 que describe la imagen que va ahí.
- **Hero** (`.hero`, `.hero-<id>`): banda de borde a borde con el color de fondo de la ilustración (`--hero-fondo`); la imagen entera a la derecha y el título con la definición a la izquierda. En la portada el título va en mayúsculas y la tesis en cursiva. Se usa en la portada y en C1 a C4. En teléfono la imagen va arriba y el texto debajo.
- **Círculo vicioso** (`[[circulo]]` y el minimapa de cada constructo): cajas redondeadas sobre un anillo elíptico; las flechas siguen el anillo y se detienen antes de cada caja.
- **Gráficos de datos** (`[[grafico:id]]`, generados en `GRAFICOS` de build/build.js): la cifra destacada en acento, el contexto en gris con etiqueta directa, y la fuente en el pie. En pantallas anchas se van a la columna derecha, junto al texto que los explica. Solo se grafican cifras que ya están verificadas en el texto.

## Regla de composición: la página se usa entera

No se deja media página vacía. Tres reglas, en este orden:

1. **El texto corrido no pasa de `--medida`** (40rem, unos 75 caracteres). Es lo único que se queda angosto, para que se lea cómodo.
2. **Lo que no es prosa ocupa todo el ancho del contenido**: tablas (`.tw`), tarjetas (`.grid`), gráficos de datos (`.dato`), fichas, figuras e índices. `--ancho` es 72rem.
3. **Lo que acompaña al texto va al lado, no debajo.** Notas (`.note`), citas (`.cita`, `blockquote`), destacados (`.band`), comentarios y cifras chicas (`.grafico`) se ponen en una columna lateral junto al párrafo que acompañan. El build lo hace solo en las páginas Markdown: cada grupo de párrafos seguido de acompañantes se envuelve en `.fila` (`.fila-txt` + `.fila-lat`). Desde 1100 px es una grilla de dos columnas; en pantallas chicas, una sola.

Al escribir: pon la nota, cita o destacado **después** del párrafo que acompaña. Si queda después de un título o de una tabla, no tiene texto al lado y se queda en la columna de lectura.

## Barra lateral: estado y navegación

- No hay barra superior en escritorio. Solo en pantallas de menos de 900 px existe una barra con el botón Menú y el buscador (`--topbar-h` es 0 en escritorio y 64 px en móvil). La búsqueda sigue abierta con `Ctrl K`, `Cmd K` o la tecla `/`.
- El ítem activo se marca solo con fondo rosado (`--fondo-acento`) y texto en acento. Sin borde ni esquinas destacadas.
- Cada página lleva a su derecha un símbolo de estado, que sale del campo `estado` de la página (en el frontmatter del `.md` o en los datos). Los símbolos son texto, no emojis:

| Símbolo | Significa | Estado de la página | Color |
|---|---|---|---|
| ✓ | Listo | `vigente` | `--acento` |
| ▻ | A medias o por revisar | `en revisión`, `borrador` | `--grape-soda` |
| ✗ | No hecho | `pendiente` | `--slate-grey` |

- Cada capítulo muestra el resumen de sus páginas: ✓ si todas están listas, ✗ si ninguna está hecha, ▻ en cualquier otro caso. Una página sin `estado` no lleva símbolo.
- El build resuelve los símbolos al final (`marcarEstadosEnBarra` en `build/build.js`), cuando ya conoce el estado de todas las páginas. Para cambiar un símbolo se cambia el `estado` de la página, nunca el HTML.
