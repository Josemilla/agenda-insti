# GEMINI.md — Contexto del proyecto «Agenda Instituto» (plugin de Obsidian)

## 1. Resumen del proyecto
Aplicación personal de seguimiento escolar para el instituto: **calendario escolar, tareas, exámenes y notas**. Es un **plugin nativo de Obsidian** (`agenda-insti`) en **TypeScript + esbuild + DOM nativo**, sin dependencias en tiempo de ejecución.
Los datos viven en notas Markdown de la bóveda (**frontmatter YAML**).
Debe sentirse como una **app nativa** en **escritorio (macOS / Arch Linux)** y en **iPhone (Obsidian iOS)**.

---

## 2. Arquitectura

### Código (este repositorio)
```text
src/
├── main.ts              # Registro del plugin, comando, icono y obsidian://agenda-insti
├── constants.ts         # Versión, pestañas, iconos, MESES y rutas de datos
├── types.ts             # Tipos compartidos
├── components/
│   └── ui.ts            # Iconos SVG, marcas de agua solo-icono y crearModal (Escape + fuera)
├── services/            # Lógica pura (sin DOM ni Obsidian) + capa única dataService.ts
└── views/
    └── InstiView.ts     # Vista contenedora y navegación inferior
styles.css               # Todos los estilos (prefijo ins-)
```

* `npm run dev`: compila al guardar. `npm run typecheck`: solo comprueba tipos. `npm run build`: comprueba tipos y compila.
* La ruta del plugin en la bóveda se define en `.env` (`PLUGIN_OUT_DIR`), que no se sube a git.

### Datos previstos (bóveda, `Agenda Instituto/`)
```text
Configuracion.md         # Curso actual, evaluación activa y festivos
Asignaturas.md           # Asignaturas (id, nombre, abreviatura, color, profesor, aula)
Tareas.md                # Tareas con fecha de entrega, estado y notas
Examenes.md              # Exámenes por evaluación, peso y calificación
```

---

## 3. Reglas de negocio (pendientes de definir en detalle)
* **Asignaturas:** id, nombre, abreviatura, color propio, profesor y aula.
* **Tareas:** asociadas a una asignatura, fecha de entrega y estado (`pendiente` / `completada`).
* **Exámenes:** asociados a una asignatura y evaluación (`1`, `2`, `3`), fecha, peso opcional y calificación (`0–10`).
* **Media:** cálculo por asignatura y por evaluación (simple o ponderada según pesos).
* **Festivos / calendario escolar:** días no lectivos y vacaciones escolares.

---

## 4. Convenciones técnicas y de diseño (heredadas de `agenda-mte`)
* **Escritura de datos:** siempre a través de `DataService` y `processFrontMatter`. Aplica **el cambio puntual sobre el contenido recién leído**; no reescribas listas enteras desde una copia en memoria, para no perder cambios sincronizados desde el iPhone.
* **Lógica pura en `services/`:** sin DOM ni Obsidian, para poder probarla aparte.
* **Caché:** invalidar con `stat.mtime`.
* **Redibujado:** cada pestaña se vuelve a pintar entera. El estado que deba conservarse (desplegables, filtros, mes/evaluación) va en propiedades de la clase, no en el DOM.
* **Acciones destructivas o de guardado:** doble pulsación (`¿Seguro?` durante 3 s).
* **iPhone (`body.is-mobile`):** respeta `env(safe-area-inset-*)` y comprueba que el teclado no tape los campos.
* **Diseño:** cabeceras `muted + strong`, marcas de agua solo-icono grandes y suaves (`stroke-width: 2.5`), barra inferior con botones tintados (inactivos) y sólido con barra inferior sombreada (activo).
* **Iconos:** SVG inline estilo Lucide (`currentColor`).
* **CSS:** clases con prefijo `ins-` y estados `is-*` (nunca `mte-`, para convivir sin choques con `agenda-mte`).

---

## 5. Instrucciones para el asistente
* Responde siempre en **español**, de forma directa, clara y sin relleno.
* **Lee siempre el archivo real en disco antes de proponer o aplicar cambios** para no pisar estilos ni lógica existente.
* **SIEMPRE explica qué cambios vas a hacer y espera el visto bueno del usuario antes de editar cualquier archivo**, sin excepciones (incluso cuando la petición parezca directa). Resume qué archivos tocarás y qué cambiará en cada uno.
* Al terminar cada bloque de mejoras, actualiza la versión en `src/constants.ts`, `manifest.json` y `package.json`.
* Comprueba siempre `npm run typecheck` antes de compilar. `npm run build` copia el resultado a la bóveda real.
* Si una petición tiene varias decisiones visuales o de comportamiento abiertas, pregunta brevemente antes de editar los archivos.
