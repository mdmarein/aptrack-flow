# CLAUDE.md — APTrack Flow

## Identidad

Herramienta local que audita si los parámetros de tracking de campañas
(`gclid`, `utm_*`, `fbclid`, etc.) sobreviven la navegación y los redirects
dentro de un sitio web. Rastreo de links, test de supervivencia del parámetro
y detección de borrado por JavaScript. **Respondé siempre en español con convenciones argentinas (voseo).**

Contexto del ecosistema: [dev/CLAUDE.md](../CLAUDE.md)

---

## Cómo correr

```bash
node server.js          # producción — abre browser automático en http://localhost:3300
node --watch server.js  # dev — hot-reload del server (alias: npm start)
```

- Sin dependencias npm obligatorias. Node.js v18+ requerido (usa `fetch` global nativo). Única excepción: `playwright-core` en `optionalDependencies` (verificación con navegador, opcional; `npm install` para habilitarla).
- Escucha solo en `127.0.0.1:3300`. `PORT` configurable por env var.
- El server abre el browser automáticamente al iniciar (excepto en modo `--watch`).
- **Sin CORS** y con validación de `Host`/`Origin` (solo localhost): el server hace fetch de URLs arbitrarias, así que no debe poder usarse desde otras webs ni por DNS rebinding.

---

## Arquitectura

```
aptrack-flow/
├── server.js              Entry point — HTTP puro + ruta de auditoría
├── lib/
│   ├── link-auditor.js    Motor de rastreo y test de parámetro (CommonJS)
│   └── browser-check.js   Verificación opcional con Chrome real (playwright-core)
├── public/
│   ├── index.html         UI completa (formulario + progreso + resultados)
│   ├── css/styles.css     Design tokens compartidos con DataB Flow
│   ├── img/               Favicons + logo.webp
│   └── js/
│       ├── main.js        Entry point del frontend (ES module)
│       └── modules/
│           └── i18n.js    Diccionario ES/EN
└── tools/
    ├── make-mac-app.sh    Genera APTrack Flow.app (Mac)
    ├── make-win-shortcut.bat
    └── make-linux-launcher.sh   Lanzador .desktop con ícono (Linux); --uninstall para quitarlo
```

---

## Backend — server.js

HTTP puro, CommonJS (`require`). Payload máximo: 1 MB.

### Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/api/audit` | Lanza la auditoría — responde con **streaming NDJSON** (una línea JSON por evento de progreso) |
| `POST` | `/api/verify` | Verifica con navegador una **selección** de resultados HTTP. Body: `{ paramNombre, paramValor, timeoutMs?, delayMs?, resultados: [...] }` (máx. 200, el server re-arma cada resultado con campos permitidos). Responde NDJSON: `navegador`, `test_navegador`, `navegador_no_disponible`, `final_verificacion { verificadas, cambiaron, fallaron, disponible }` |
| `GET` | `/api/capabilities` | `{ navegador: { disponible, codigo?, motivo? } }` — `codigo`: `sin_libreria` \| `sin_navegador`. `?refresh=1` vuelve a comprobar (solo se cachea el caso "disponible") |
| `GET` | `/api/health` | Health check: `{ ok: true, ts, port }` |
| `GET` | `/*` | Sirve estáticos desde `public/` — sin fallback a `index.html`, 404 si no existe |

### POST /api/audit — body y eventos

**Body (JSON):**
```json
{
  "url": "https://ejemplo.com",
  "paramNombre": "gclid",
  "paramValor": "test123",
  "maxUrls": 30,
  "delayMs": 300,
  "timeoutMs": 8000,
  "verificarNavegador": false
}
```

**Eventos NDJSON emitidos:**
```js
{ tipo: 'crawl',         url, visitadas }                 // URL que se está rastreando
{ tipo: 'error_crawl',   url, error }                     // fallo al rastrear esa URL
{ tipo: 'fallback_curl', url }                            // se reintentó con curl
{ tipo: 'fuente',        total }                          // terminó el crawl, empieza el test
{ tipo: 'test',  original, final, sobrevive, redirigida, status, viaFallback, posibleLimpiezaJs, finalEstimadoTrasJs, categoriaVerif }
{ tipo: 'error_test', original, final, sobrevive: false, status?, error }  // error de red o HTTP no-2xx/3xx
{ tipo: 'navegador', url, indice, total }                 // verificando esa URL con Chrome
{ tipo: 'test_navegador', ...resultado }                  // versión medida del resultado; el front reemplaza la fila por `original`
{ tipo: 'navegador_no_disponible', motivo }               // se sigue solo con el resultado HTTP
{ tipo: 'final', totalUrls, sobreviven, perdidos, redirigidos, advertencias, resultados }
{ tipo: 'error_fatal', error }                            // fallo crítico no recuperable
```

"perdido" = no sobrevive, o hubo redirect real, o se detectó limpieza JS (los errores cuentan como perdidos).
Si el cliente corta la conexión, el server aborta la auditoría (`AbortSignal` hasta `auditarSitio`).

**Por qué NDJSON sobre `POST` y no `EventSource`:** `EventSource` solo soporta `GET`, lo que impide mandar la config de la auditoría en el body. Se optó por `fetch()` con `ReadableStream` en el cliente.

---

## Motor de auditoría — lib/link-auditor.js

CommonJS puro, sin dependencias npm. Exporta `auditarSitio(url, param, opciones, onEvento)`. `opciones.signal` (AbortSignal) cancela el rastreo.

### Flujo

```
URL inicial → extraer links internos (<a href> + <meta http-equiv="refresh">)
    → filtrar (mismo dominio, sin extensiones multimedia, sin redes sociales)
    → por cada URL: agregar parámetro + seguir redirects con fetch nativo
    → detectar si el parámetro sobrevive en response.url (URL final)
    → detectar borrado por JS (heurística: busca history.replaceState/pushState en el HTML)
    → si fetch falla o devuelve 403/406/429/451/503: reintentar con curl del sistema
    → emitir evento por cada paso → resultado final
```

### Decisiones técnicas clave

**Crawling server-side (no client-side):**
El `fetch` a sitios de terceros corre en `server.js`, no en el browser. Un tab del browser no puede hacer `fetch` a un dominio ajeno por CORS (la mayoría de landing pages de campañas no tienen headers permisivos). El frontend solo consume `/api/audit` en `localhost`.

**Regex sobre DOMParser:**
Extrae `<a href>` con regex sobre el HTML crudo — sin árbol DOM, sin cheerio/jsdom. Suficiente para el caso de uso (solo necesitamos los `href`) y mantiene zero deps.

**Seguimiento de `<meta http-equiv="refresh">`:**
A diferencia de `location.replace()` (JS), este es un mecanismo HTML declarativo — se puede parsear con regex igual que los `href`. Se sigue automáticamente.

**User-Agent honesto (no impersona navegador):**
Varios WAFs bloquean el patrón "dice ser un browser pero no tiene el fingerprint TLS/JS de uno". Declararse como bot de auditoría suele pasar sin problemas y es la práctica ética esperada.

**Fallback a curl del sistema:**
Cuando fetch nativo devuelve 403/406/429/451/503 (típico de WAFs que bloquean por fingerprint TLS de OpenSSL/undici), reintenta con `curl` del sistema vía `child_process.execFile`. En macOS, `curl` usa SecureTransport (TLS del SO), que tiene distinto fingerprint JA3 y suele pasar. No es una dependencia npm — es una herramienta del sistema.

**Qué se puede verificar con navegador (`categoriaVerif`):** cada resultado HTTP se clasifica en `recomendada` (HTTP dice "sobrevive"), `bloqueo` (error de red/timeout o 403/406/429/451/503: Chrome puede pasar donde fetch/curl no), `error_real` (404/410/otro 4xx-5xx) y `perdida_http` (redirect/meta-refresh ya perdió el parámetro). El flujo normal es en dos pasos: `/api/audit` (solo HTTP) y, a elección del usuario, `/api/verify` con las filas elegidas. La opción `verificarNavegador: true` de `/api/audit` es el atajo "verificar automáticamente las recomendadas al terminar". En la UI se preseleccionan `recomendada` y `bloqueo`; las otras dos quedan sin marcar. Si no hay librería/navegador, el panel muestra cómo instalar y un botón "volver a comprobar" (sin reiniciar el server).

**JavaScript: heurística por defecto, medición opcional:**
El chequeo HTTP detecta borrado de parámetros por JS solo por heurística (busca `history.replaceState`/`pushState` en el HTML fuente). Con `verificarNavegador: true` (o vía `/api/verify`), `lib/browser-check.js` re-carga en Chrome/Edge headless (vía `playwright-core`, canal `chrome`/`msedge`) las URLs elegidas, espera `load` + `networkidle` (best effort) + 1,5 s, y lee `page.url()`. Si HTTP había visto "sobrevive" y la página final es la misma, `posibleLimpiezaJs` pasa a ser un dato medido; en los demás casos (error/bloqueo previo, parámetro ya perdido, o el JS llevó a otra página) el resultado del navegador reemplaza al de HTTP. Los resultados verificados llevan `verificadoEnNavegador: true`. Límites: no interactúa con la página (banners de cookies), y un WAF puede bloquear al navegador automatizado (queda `errorNavegador` y se conserva el resultado HTTP). Si falta la librería o el navegador, el modo se deshabilita sin romper nada.

### Opciones

```js
{
  verificarConNavegador: false, // re-chequeo con Chrome real (requiere playwright-core)
  maxUrls: 30,              // máximo de URLs a rastrear (1–200)
  timeoutMs: 8000,          // timeout por request
  delayEntreRequestsMs: 300 // throttle entre requests (scraping ético)
}
```

---

## Frontend — public/js/

### main.js

ES module. Maneja toda la UI:
- Formulario de configuración (URL, parámetro, opciones avanzadas)
- Consumo del streaming NDJSON de `/api/audit` y `/api/verify` con `fetch()` + `ReadableStream` (helper común `leerNdjson`)
- Renderizado del log en vivo (card B)
- Renderizado de resultados y tabla filtrable (card C). Resumen siempre calculado desde `state.resultados` (única fuente de verdad)
- **Panel de verificación con navegador:** grupos por `categoriaVerif` con selección por defecto (`recomendada` + `bloqueo`), atajos Todas/Ninguna/Solo recomendadas, columna de checkboxes en la tabla, cancelar, "Ahora no" + botón para reabrir. Si `/api/capabilities` dice "no disponible" muestra el aviso con `npm install` y "volver a comprobar" (`?refresh=1`)
- Un solo audit/verificación a la vez (el botón Iniciar se deshabilita; una auditoría nueva aborta la verificación en curso)
- Export a CSV via Blob URL (incluye la columna "Verificada con navegador")

### modules/i18n.js

Mismo patrón que DataB Flow: `LANG` se resuelve desde `window.__APTRACKFLOW_LANG` (seteado por inline script en `<head>`) antes de que cargue el módulo. Exporta `t(key)` y `applyI18n()`.

**localStorage keys:**
- `aptrackflow-lang` — idioma (`'es'` | `'en'`)
- `aptrackflow-theme` — tema (`'light'` | `'dark'` / ausente = dark)
- `aptrackflow-autoverify` — `'1'` | `'0'`: verificar automáticamente las recomendadas al terminar (checkbox de Opciones avanzadas ↔ checkbox del panel)

---

## Convenciones de código

- **Backend**: CommonJS, Node 18+, sin `document`/DOM
- **Frontend**: ES modules, sin `require`
- `t('clave')` para todos los strings visibles al usuario
- Eventos del stream: siempre objeto `{ tipo, ...datos }` — el frontend filtra por `tipo`
- El server **no importa** nada del frontend y viceversa — la única interfaz es la API HTTP

---

## Testing manual

No hay test suite automatizada. Para verificar un cambio:

1. `node server.js` (o `node --watch server.js`)
2. Abrir `http://localhost:3300` en Chrome
3. Ingresar una URL real con parámetros de tracking conocidos
4. Verificar que el log en vivo muestre rastreo y test correctamente
5. Revisar la tabla de resultados y el export CSV
6. Cambiar idioma y tema — verificar que persistan al recargar

**Si el cambio toca la verificación con navegador** (requiere `npm install`):
- Levantar un sitio local de prueba con las 4 categorías: página normal, `history.replaceState` real, `location.replace` a otra página, una que mencione `replaceState` sin ejecutarlo (falso positivo de la heurística), un 404 con el parámetro, y un "WAF" simulado que devuelva 403 si falta el header `upgrade-insecure-requests` (Chrome lo manda; `fetch`/`curl` no)
- Probar: selección por defecto, por grupo y por fila, verificar, **cancelar a mitad** (debe conservar lo verificado y no dejar procesos Chrome huérfanos) y "Ahora no" + reabrir
- Probar el estado sin librería (renombrar `node_modules` y **reiniciar el server**: la disponibilidad "true" queda cacheada) y "volver a comprobar" tras restaurarla, sin reiniciar

**Si el cambio toca `tools/make-linux-launcher.sh`:** no hay Linux a mano; se prueba en un `HOME` temporal simulando `uname` → `Linux` (shim en `PATH`), con rutas con espacios y caracteres especiales, validando el `Exec`/`Path` del `.desktop` con las dos capas de escape de la especificación, y probando `--uninstall` y la idempotencia.

> Pendiente de probar: detección de Chrome/Edge en Windows y Linux, y el lanzador en un escritorio Linux real.

---

## Versionado y flujo git

- **Git:** se commitea y pushea **directo a `main`**. Sin ramas ni PRs (decisión explícita del usuario, 2026-12-31). Mensajes en inglés (`feat:`, `fix:`, `docs:`, `chore:`).
- **Versión (semver, hoy `0.2.0`):** al publicar cambios relevantes actualizar **todos** estos lugares a la vez: `package.json`, `package-lock.json` (2 apariciones de `"version"`), el badge `badge/version-X.Y.Z-blue` de `README.md` y `README.en.md`, y crear el tag anotado `vX.Y.Z` (`git tag -a vX.Y.Z -m "vX.Y.Z"` + `git push origin vX.Y.Z`). Verificar con `grep -rn "<versión vieja>" package.json package-lock.json README.md README.en.md`.
- **Qué sube qué (mientras sea `0.x`):** funcionalidad nueva o cambio de comportamiento → minor (0.1.0 → 0.2.0); solo correcciones → patch. El `User-Agent` del auditor (`APTrackFlowAuditor/1.0`) **no** es la versión de la app: no tocarlo en un bump (puede cambiar cómo lo tratan los WAF).
- **Releases de GitHub:** existe la de `v0.1.0`; la de `v0.2.0` no se creó (contenido público, se hace solo si el usuario lo pide).
- **Historial de versiones:**
  - `0.1.0` — auditoría HTTP + heurística de limpieza JS, export CSV, ES/EN, tema claro/oscuro.
  - `0.2.0` — endurecimiento (crash por directorios, sin CORS + validación Host/Origin, aborto al desconectar, parsing de HTML/meta-refresh, errores HTTP, UI sin estados colgados), **verificación opcional con navegador** (`playwright-core`) con selección de URLs, `/api/verify` y `/api/capabilities`, lanzador para Linux, `INSTRUCTIVO-NAVEGADOR.md`.
