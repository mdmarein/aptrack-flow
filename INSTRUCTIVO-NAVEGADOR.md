# Instructivo — Activar la verificación con navegador

Guía para instalar `playwright-core` y poder usar la opción **Verificar con navegador (Chrome)** de APTrack Flow.

> **¿Hace falta?** No. Sin esto, APTrack Flow funciona igual con chequeo HTTP. Instalalo solo si querés medir con certeza los parámetros que una página borra con JavaScript (`history.replaceState`) o los redirects por JS (`location.replace`).

---

## Qué vas a instalar

- **`playwright-core`**: una librería chica (unos pocos MB) que controla un navegador desde Node.js.
- **No descarga ningún navegador.** Usa el **Google Chrome** o **Microsoft Edge** que ya tengas instalado.

---

## Requisitos

| Requisito | Detalle |
|-----------|---------|
| Node.js | v18 o superior (`node -v` para verificar) |
| Navegador | **Google Chrome** o **Microsoft Edge** instalado en el sistema |
| Internet | Solo durante la instalación (para bajar la librería de npm) |

> En Linux, Playwright busca el Chrome estable (`google-chrome`) o Edge. Un Chromium instalado desde el gestor de paquetes no se detecta.

---

## Instalación

### 1. Abrí una terminal **dentro de la carpeta del proyecto**

Este paso es el más importante: `npm install` solo funciona parado en la carpeta que contiene el archivo `package.json` (la carpeta `aptrack-flow`). Si lo corrés desde tu carpeta personal u otra, falla con `ENOENT ... package.json`.

**Mac / Linux** — movete a la carpeta con `cd` (reemplazá la ruta por donde tengas el proyecto):

```bash
cd ruta/a/aptrack-flow
```

Tip: escribí `cd ` (con un espacio) y arrastrá la carpeta `aptrack-flow` desde Finder a la terminal; se completa sola la ruta. Después Enter.

**Windows** — abrí la carpeta `aptrack-flow` en el Explorador, clic en la barra de direcciones, escribí `cmd` y Enter.

**Comprobá que estás en el lugar correcto** antes de seguir:

```bash
ls package.json
```

(En Windows: `dir package.json`.) Si responde `package.json`, seguí. Si dice `No such file or directory`, todavía no estás en la carpeta del proyecto.

### 2. Instalá las dependencias

```bash
npm install
```

Debería terminar en pocos segundos con algo como `added 1 package`. Se crea la carpeta `node_modules/` dentro del proyecto (es normal; no se sube a git).

### 3. Reiniciá APTrack Flow

El server detecta la librería al arrancar, así que si estaba corriendo, cerralo y volvelo a abrir.

```bash
node server.js
```

### 4. Verificá que quedó activo

Con el server corriendo, en otra terminal:

```bash
curl http://localhost:3300/api/capabilities
```

- Respuesta `{"navegador":{"disponible":true}}` → todo listo.
- Respuesta con `"disponible":false` → mirá el campo `motivo` y la sección *Problemas frecuentes*.

También lo ves en la app: en **Opciones avanzadas**, el checkbox **Verificar automáticamente las recomendadas al terminar (Chrome)** debe estar habilitado. Si está deshabilitado, debajo muestra el motivo. Y al terminar una auditoría, en lugar del panel "Verificación con navegador" vas a ver el aviso "no disponible" con el comando a ejecutar.

---

## Cómo se usa

1. Completá la URL y el parámetro como siempre e iniciá la auditoría. El chequeo HTTP corre primero, como siempre.
2. Al terminar aparece el panel **Verificación con navegador**, con las URLs agrupadas y **ya marcadas las más útiles**:
   - ✅ **Recomendadas** — HTTP dice "sobrevive" (el JS podría borrar el parámetro).
   - ✅ **Posible bloqueo** — errores 403/429/timeout (un navegador real a veces pasa donde `fetch` no).
   - ☐ **Error real** — 404/410 u otro error (la página probablemente no existe).
   - ☐ **Perdidas por HTTP** — redirect / meta-refresh (un navegador haría lo mismo).
3. Ajustá la selección por grupo, con los atajos *Todas / Ninguna / Solo recomendadas*, o fila por fila con los checkboxes de la tabla. El panel te dice cuántas URLs elegiste y cuánto tardaría.
4. Tocá **Verificar N URLs**. Vas a ver *"Verificando (n/N)"* y cada fila se actualiza en vivo. Podés **Cancelar** y se conserva lo ya verificado.

Si no querés verificar, tocá **Ahora no**: el panel se pliega y queda el botón *Verificar con navegador…* en el pie de los resultados por si cambiás de idea.

**Atajo:** si siempre querés verificar las recomendadas, tildá *Verificar automáticamente las recomendadas al terminar* (en Opciones avanzadas o en el panel). Se recuerda para la próxima vez.

Detalles a tener en cuenta:

- Las filas ya verificadas muestran el sello *✓ navegador* y el CSV agrega la columna *Verificada con navegador*.
- Tarda unos **2 segundos por URL**, así que con muchas URLs la auditoría se alarga.
- Se abre Chrome/Edge **en segundo plano** (sin ventana visible).
- Un parámetro que la página pierde recién después de que el usuario interactúa (por ejemplo, al aceptar un banner de cookies) **no se detecta**.
- Si un WAF bloquea al navegador automatizado, esa URL conserva el resultado HTTP.

---

## Problemas frecuentes

| Síntoma | Causa y solución |
|---------|------------------|
| `npm error ENOENT ... Could not read package.json` | Corriste `npm install` fuera de la carpeta del proyecto (por ejemplo, en tu carpeta personal). Hacé `cd` a `aptrack-flow` y verificá con `ls package.json` (ver paso 1). |
| `playwright-core no está instalado` | No se corrió `npm install` en la carpeta correcta, o no se reinició el server. Repetí los pasos 1–3. |
| `No se encontró Chrome ni Edge instalado` | Instalá [Google Chrome](https://www.google.com/chrome/) o Microsoft Edge y reiniciá el server. |
| `npm install` se queda colgado sin mostrar nada | Suele ser un **firewall de salida** (LuLu, Little Snitch, etc.) esperando que autorices a `node` o `npm` a conectarse a `registry.npmjs.org`. Buscá la alerta y permitila. También puede ser un problema de permisos en `~/.npm`: probá `npm install --cache ./.npm-cache` (podés borrar esa carpeta después). |
| `EACCES` / error de permisos | No uses `sudo`. Corré el comando en una carpeta donde tengas permisos de escritura (por ejemplo, tu carpeta de Documentos). |
| La app sigue diciendo "no disponible" tras instalar | Tocá **Ya lo instalé, volver a comprobar** en el aviso (no hace falta reiniciar el server). Para que el checkbox de Opciones avanzadas también se habilite, recargá la página. |
| `npm: command not found` | Node.js no está instalado o no está en el PATH. Ver la sección "Antes de empezar: instalar Node.js" del README. |

---

## Desinstalar

Para volver al modo solo-HTTP, borrá la carpeta `node_modules/` del proyecto. La app sigue funcionando y el checkbox queda deshabilitado.
