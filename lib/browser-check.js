/**
 * browser-check.js
 * -----------------------------------------------------------
 * Verificación OPCIONAL con navegador real (Chrome/Edge del sistema, vía
 * `playwright-core`). A diferencia del chequeo HTTP, acá sí se ejecuta el
 * JavaScript de la página, así que se mide la URL que realmente queda en la
 * barra de direcciones (history.replaceState, location.replace, etc.) en
 * vez de estimarla con una heurística.
 *
 * `playwright-core` es una optionalDependency: si no está instalada, o no
 * hay Chrome/Edge en el sistema, `disponibilidad()` lo informa y el resto
 * de la app sigue funcionando sin cambios (HTTP puro, zero deps).
 *
 * No clickea banners de cookies ni interactúa con la página: un parámetro
 * que se pierda recién tras una interacción del usuario no se detecta.
 */

'use strict';

const CANALES = ['chrome', 'msedge'];

function cargarPlaywright() {
  try {
    return require('playwright-core');
  } catch {
    return null;
  }
}

// Error con un `codigo` para que la UI pueda mostrar la ayuda correcta:
//   sin_libreria   → falta `npm install` (playwright-core)
//   sin_navegador  → la librería está, pero no hay Chrome/Edge
function errorConCodigo(codigo, mensaje) {
  const e = new Error(mensaje);
  e.codigo = codigo;
  return e;
}

// Abre un navegador headless del sistema. El caller debe cerrarlo.
async function abrirNavegador() {
  const pw = cargarPlaywright();
  if (!pw) throw errorConCodigo('sin_libreria', 'playwright-core no está instalado (npm install)');
  let ultimoError = null;
  for (const channel of CANALES) {
    try {
      return await pw.chromium.launch({ channel, headless: true });
    } catch (err) {
      ultimoError = err;
    }
  }
  throw errorConCodigo('sin_navegador', `No se encontró Chrome ni Edge instalado${ultimoError ? ` (${ultimoError.message.split('\n')[0]})` : ''}`);
}

// Resultado cacheado: abrir un navegador para probar es lento. Solo se
// cachea el caso "disponible": si no lo está, se vuelve a comprobar cada vez
// (así el usuario puede instalar y usar "volver a comprobar" sin reiniciar).
let disponibilidadCache = null;

function disponibilidad({ refresh = false } = {}) {
  if (refresh) disponibilidadCache = null;
  if (!disponibilidadCache) {
    disponibilidadCache = (async () => {
      try {
        const browser = await abrirNavegador();
        await browser.close();
        return { disponible: true };
      } catch (err) {
        return { disponible: false, codigo: err.codigo || 'sin_navegador', motivo: err.message };
      }
    })();
    disponibilidadCache.then((d) => { if (!d.disponible) disponibilidadCache = null; });
  }
  return disponibilidadCache;
}

/**
 * Carga `url` en el navegador y devuelve la URL final tras ejecutar el JS.
 *
 * @param {import('playwright-core').Browser} browser
 * @param {string} url - URL ya con el parámetro de test
 * @param {{nombre: string, valor: string}} param
 * @param {{timeoutMs: number, esperaMs?: number, userAgent?: string, signal?: AbortSignal}} opts
 * @returns {Promise<{urlFinal: string, sobrevive: boolean, status: number|null}>}
 */
async function medirEnNavegador(browser, url, param, opts) {
  const { timeoutMs, esperaMs = 1500, userAgent, signal } = opts;
  const context = await browser.newContext(userAgent ? { userAgent } : {});
  const alAbortar = () => { context.close().catch(() => {}); };
  if (signal) {
    if (signal.aborted) alAbortar();
    else signal.addEventListener('abort', alAbortar, { once: true });
  }
  try {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });
    // Dar tiempo a scripts diferidos / redirects por JS. networkidle puede no
    // alcanzarse nunca (analytics, polling): no es un error, seguimos igual.
    await page.waitForLoadState('networkidle', { timeout: Math.min(timeoutMs, 5000) }).catch(() => {});
    await page.waitForTimeout(esperaMs);

    const urlFinal = page.url();
    const valorFinal = new URL(urlFinal).searchParams.get(param.nombre);
    return {
      urlFinal,
      sobrevive: valorFinal !== null && valorFinal.toLowerCase() === param.valor.toLowerCase(),
      status: response ? response.status() : null,
    };
  } finally {
    signal?.removeEventListener('abort', alAbortar);
    await context.close().catch(() => {});
  }
}

module.exports = { abrirNavegador, disponibilidad, medirEnNavegador };
