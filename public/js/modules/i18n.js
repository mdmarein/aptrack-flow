/**
 * i18n.js — Internacionalización ES / EN
 * APTrack-Flow · Tracking Param Audit
 *
 * window.__APTRACKFLOW_LANG debe ser seteado por el inline <script> en
 * index.html antes de que este módulo se cargue, para que LANG se
 * resuelva correctamente.
 */

export const LANG = (typeof window !== 'undefined' ? window.__APTRACKFLOW_LANG : null) || 'es';

const DICT = {
  es: {
    // ── Encabezado ────────────────────────────────────────────
    'header.tagline':        'Auditoría de parámetros de tracking',
    'header.theme_to_light': 'Cambiar a modo claro',
    'header.theme_to_dark':  'Cambiar a modo oscuro',
    'header.lang_btn':       'EN',
    'header.lang_title':     'Switch to English',

    // ── Card A: configurar ──────────────────────────────────────
    'card.config':           'A — Configurar Auditoría',
    'card.progress':         'B — Progreso en vivo',
    'card.results':          'C — Resultados',

    'config.url_label':      'URL del sitio a auditar',
    'config.url_ph':         'https://ejemplo.com/landing',
    'config.url_hint':       'Se rastrean solo links internos del mismo dominio.',
    'config.param_label':    'Parámetro a testear',
    'config.value_label':    'Valor de prueba',
    'config.advanced':       'Opciones avanzadas',
    'config.max_urls':       'Máx. URLs a rastrear',
    'config.delay':          'Delay entre requests (ms)',
    'config.timeout':        'Timeout por request (ms)',
    'config.browser':        'Verificar automáticamente las recomendadas al terminar (Chrome)',
    'config.browser_hint':   'Al terminar el chequeo HTTP, re-verifica con navegador las URLs que sobreviven. Después podés elegir verificar otras.',
    'config.browser_na':     'No disponible en esta máquina',
    'config.start_btn':      'Iniciar auditoría',

    // ── Card B: progreso ─────────────────────────────────────────
    'progress.visited':      'URLs visitadas',
    'progress.tested':       'Testeadas',
    'progress.survive':      'Sobreviven',
    'progress.lost':         'Perdidos',
    'progress.crawling':     'Rastreando…',
    'progress.testing':      'Testeando parámetro',
    'progress.browser':      'Verificando en navegador',
    'progress.done':         'Completado',
    'progress.cancel':       'Cancelar',

    // ── Log de progreso ───────────────────────────────────────────
    'log.crawling':          'rastreando',
    'log.error':             'error',
    'log.curl_fallback':     'vía curl (fallback)',
    'log.browser':           'verificando en navegador…',
    'log.browser_na':        'Navegador no disponible — se mantiene el resultado HTTP',
    'log.survives':          'sobrevive',
    'log.lost':              'perdido',

    // ── Card C: resultados ────────────────────────────────────────
    'results.retention':     (pct) => `${pct}% de retención`,
    'results.no_data':       'Sin datos',
    // ── Verificación con navegador ───────────────────────────
    'verify.title':          'Verificación con navegador',
    'verify.desc':           'Ejecuta el JavaScript de cada página para confirmar si realmente pierde el parámetro. ~2 s por URL.',
    'verify.group.recomendada':  'Recomendadas — HTTP dice "sobrevive"',
    'verify.group.bloqueo':      'Posible bloqueo — error 403/429/timeout…',
    'verify.group.error_real':   'Error real — 404/410 u otro error HTTP',
    'verify.group.perdida_http': 'Perdidas por HTTP — redirect / meta-refresh',
    'verify.all':            'Todas',
    'verify.none':           'Ninguna',
    'verify.recommended':    'Solo recomendadas',
    'verify.selected':       (n, secs) => `Elegidas: ${n} URLs · ~${secs} s`,
    'verify.long':           (min) => ` · puede tardar ~${min} min`,
    'verify.start':          (n) => `Verificar ${n} URLs`,
    'verify.none_selected':  'Elegí al menos una URL',
    'verify.not_now':        'Ahora no',
    'verify.reopen':         'Verificar con navegador…',
    'verify.auto':           'Verificar siempre las recomendadas al terminar',
    'verify.running':        (i, n) => `Verificando (${i}/${n})`,
    'verify.done':           (n, c) => `Verificadas ${n} · ${c} cambiaron de resultado`,
    'verify.failed':         (n) => `${n} no se pudieron verificar (se mantiene el resultado HTTP)`,
    'verify.cancelled':      'Verificación cancelada',
    'verify.na_title':       'Verificación con navegador no disponible',
    'verify.na_lib':         'Falta instalar la librería. En la carpeta del proyecto ejecutá:',
    'verify.na_browser':     'No se encontró Chrome ni Edge. Instalá uno de los dos y volvé a comprobar.',
    'verify.na_generic':     'No se pudo iniciar el navegador.',
    'verify.guide':          'Ver instructivo',
    'verify.copy':           'Copiar',
    'verify.copied':         'Copiado',
    'verify.recheck':        'Ya lo instalé, volver a comprobar',
    'verify.still_na':       'Sigue sin estar disponible.',
    'verify.now_ok':         '¡Listo! Ya está disponible.',
    'badge.verified':        '✓ navegador',
    'table.verified_csv':    'Verificada con navegador',
    'results.verified':      (n, total) => `${n} de ${total} verificadas con navegador`,
    'results.new_audit':     'Nueva auditoría',
    'results.download_csv':  'Descargar CSV',

    'sum.tested':            'URLs testeadas',
    'sum.survive':           'Sobreviven',
    'sum.lost':              'Perdidos',
    'sum.redirect':          'Redirigen',
    'sum.warn':              'A verificar',
    'sum.retention':         'Retención',

    'filter.all':            'Todos',
    'filter.survive':        'Sobreviven',
    'filter.lost':           'Perdidos',
    'filter.redirect':       'Redirigen',
    'filter.warn':           'A verificar',
    'filter.errors':         'Errores',

    'table.status':          'Estado',
    'table.url_original':    'URL original (con parámetro)',
    'table.url_final':       'URL final',
    'table.redirects':       '¿Redirige?',
    'table.js_warn':         '¿Limpieza JS?',
    'table.http_status':     'Status',

    'badge.survive':         'Sobrevive',
    'badge.lost':            'Perdido',
    'badge.error':           'Error',
    'badge.yes':             'Sí',
    'badge.no':              'No',
    'badge.warn_title':      'El servidor entrega el parámetro, pero esta página lo borra de la URL con JavaScript (history.replaceState/pushState) apenas carga — un navegador real podría perderlo. Verificá manualmente.',
    'badge.warn_title_measured': 'Medido en un navegador real: el servidor entrega el parámetro, pero la página lo borra de la URL con JavaScript al cargar.',
    'table.js_estimated':    (url) => `estimado tras limpieza JS: ${url}`,
    'table.js_estimated_title': 'Estimación heurística: asume que el script borra todo el query string. No se ejecutó el JS real — el sitio podría comportarse distinto.',

    'empty.no_filter':       'No hay resultados para este filtro.',

    // ── Validación del formulario ─────────────────────────────────
    'err.url_required':      'Ingresá la URL del sitio a auditar.',
    'err.url_invalid':       'La URL no es válida (debe incluir http:// o https://).',
    'err.param_required':    'Ingresá el nombre del parámetro a testear (ej. gclid).',
    'err.value_required':    'Ingresá un valor de prueba para el parámetro.',

    // ── Toasts ──────────────────────────────────────────────────
    'toast.connect_error':   'No se pudo conectar con el servidor.',
    'toast.start_error':     'Error al iniciar la auditoría.',
    'toast.connection_lost': 'Se cortó la conexión con el servidor.',
    'toast.fatal_error':     'Error inesperado durante la auditoría.',
    'toast.no_urls':         'No se pudo acceder a ninguna URL del sitio. Revisá el log de progreso.',
    'toast.lost_n':          (n) => `Auditoría completa: ${n} URL(s) perdieron el parámetro.`,
    'toast.lost_and_warn_n': (lost, warn) => `Auditoría completa: ${lost} URL(s) perdieron el parámetro · ${warn} a verificar manualmente (limpieza por JS).`,
    'toast.warn_n':          (n) => `Auditoría completa: ${n} URL(s) a verificar manualmente (posible limpieza de URL por JS).`,
    'toast.all_survive':     'Auditoría completa: el parámetro sobrevivió en todas las URLs.',
    'toast.no_results_dl':   'No hay resultados para descargar.',

    // ── Footer ────────────────────────────────────────────────────
    'footer.tagline':        'Auditoría de parámetros de tracking',
  },

  en: {
    // ── Header ────────────────────────────────────────────────
    'header.tagline':        'Tracking parameter audit',
    'header.theme_to_light': 'Switch to light mode',
    'header.theme_to_dark':  'Switch to dark mode',
    'header.lang_btn':       'ES',
    'header.lang_title':     'Cambiar a Español',

    // ── Card A: configure ──────────────────────────────────────
    'card.config':           'A — Configure Audit',
    'card.progress':         'B — Live progress',
    'card.results':          'C — Results',

    'config.url_label':      'Site URL to audit',
    'config.url_ph':         'https://example.com/landing',
    'config.url_hint':       'Only internal links on the same domain are crawled.',
    'config.param_label':    'Parameter to test',
    'config.value_label':    'Test value',
    'config.advanced':       'Advanced options',
    'config.max_urls':       'Max. URLs to crawl',
    'config.delay':          'Delay between requests (ms)',
    'config.timeout':        'Timeout per request (ms)',
    'config.browser':        'Auto-verify the recommended ones when finished (Chrome)',
    'config.browser_hint':   'When the HTTP check ends, re-verifies surviving URLs in a browser. You can then choose to verify others.',
    'config.browser_na':     'Not available on this machine',
    'config.start_btn':      'Start audit',

    // ── Card B: progress ─────────────────────────────────────────
    'progress.visited':      'URLs visited',
    'progress.tested':       'Tested',
    'progress.survive':      'Survive',
    'progress.lost':         'Lost',
    'progress.crawling':     'Crawling…',
    'progress.testing':      'Testing parameter',
    'progress.browser':      'Verifying in browser',
    'progress.done':         'Done',
    'progress.cancel':       'Cancel',

    // ── Progress log ───────────────────────────────────────────
    'log.crawling':          'crawling',
    'log.error':             'error',
    'log.curl_fallback':     'via curl (fallback)',
    'log.browser':           'verifying in browser…',
    'log.browser_na':        'Browser not available — keeping the HTTP result',
    'log.survives':          'survives',
    'log.lost':              'lost',

    // ── Card C: results ────────────────────────────────────────────
    'results.retention':     (pct) => `${pct}% retention`,
    'results.no_data':       'No data',
    // ── Browser verification ─────────────────────────────────
    'verify.title':          'Browser verification',
    'verify.desc':           'Runs each page\'s JavaScript to confirm whether it really loses the parameter. ~2 s per URL.',
    'verify.group.recomendada':  'Recommended — HTTP says "survives"',
    'verify.group.bloqueo':      'Possible block — 403/429/timeout error…',
    'verify.group.error_real':   'Real error — 404/410 or other HTTP error',
    'verify.group.perdida_http': 'Lost over HTTP — redirect / meta-refresh',
    'verify.all':            'All',
    'verify.none':           'None',
    'verify.recommended':    'Recommended only',
    'verify.selected':       (n, secs) => `Selected: ${n} URLs · ~${secs} s`,
    'verify.long':           (min) => ` · may take ~${min} min`,
    'verify.start':          (n) => `Verify ${n} URLs`,
    'verify.none_selected':  'Select at least one URL',
    'verify.not_now':        'Not now',
    'verify.reopen':         'Verify with browser…',
    'verify.auto':           'Always verify the recommended ones when finished',
    'verify.running':        (i, n) => `Verifying (${i}/${n})`,
    'verify.done':           (n, c) => `Verified ${n} · ${c} changed result`,
    'verify.failed':         (n) => `${n} could not be verified (HTTP result kept)`,
    'verify.cancelled':      'Verification cancelled',
    'verify.na_title':       'Browser verification not available',
    'verify.na_lib':         'The library is not installed. In the project folder run:',
    'verify.na_browser':     'Chrome or Edge was not found. Install one of them and check again.',
    'verify.na_generic':     'The browser could not be started.',
    'verify.guide':          'See guide',
    'verify.copy':           'Copy',
    'verify.copied':         'Copied',
    'verify.recheck':        'I installed it, check again',
    'verify.still_na':       'Still not available.',
    'verify.now_ok':         'Done! It is now available.',
    'badge.verified':        '✓ browser',
    'table.verified_csv':    'Verified with browser',
    'results.verified':      (n, total) => `${n} of ${total} verified with browser`,
    'results.new_audit':     'New audit',
    'results.download_csv':  'Download CSV',

    'sum.tested':            'URLs tested',
    'sum.survive':           'Survive',
    'sum.lost':              'Lost',
    'sum.redirect':          'Redirect',
    'sum.warn':              'To check',
    'sum.retention':         'Retention',

    'filter.all':            'All',
    'filter.survive':        'Survive',
    'filter.lost':           'Lost',
    'filter.redirect':       'Redirect',
    'filter.warn':           'To check',
    'filter.errors':         'Errors',

    'table.status':          'Status',
    'table.url_original':    'Original URL (with param)',
    'table.url_final':       'Final URL',
    'table.redirects':       'Redirects?',
    'table.js_warn':         'JS cleanup?',
    'table.http_status':     'HTTP',

    'badge.survive':         'Survives',
    'badge.lost':            'Lost',
    'badge.error':           'Error',
    'badge.yes':             'Yes',
    'badge.no':              'No',
    'badge.warn_title':      'The server delivers the parameter, but this page strips it from the URL with JavaScript (history.replaceState/pushState) right after loading — a real browser could lose it. Verify manually.',
    'badge.warn_title_measured': 'Measured in a real browser: the server delivers the parameter, but the page strips it from the URL with JavaScript on load.',
    'table.js_estimated':    (url) => `estimated after JS cleanup: ${url}`,
    'table.js_estimated_title': 'Heuristic estimate: assumes the script strips the whole query string. The real JS was not executed — the site could behave differently.',

    'empty.no_filter':       'No results for this filter.',

    // ── Form validation ─────────────────────────────────────────
    'err.url_required':      'Enter the site URL to audit.',
    'err.url_invalid':       'Invalid URL (must include http:// or https://).',
    'err.param_required':    'Enter the parameter name to test (e.g. gclid).',
    'err.value_required':    'Enter a test value for the parameter.',

    // ── Toasts ──────────────────────────────────────────────────
    'toast.connect_error':   'Could not connect to the server.',
    'toast.start_error':     'Error starting the audit.',
    'toast.connection_lost': 'Connection to the server was lost.',
    'toast.fatal_error':     'Unexpected error during the audit.',
    'toast.no_urls':         'Could not reach any URL on the site. Check the progress log.',
    'toast.lost_n':          (n) => `Audit complete: ${n} URL(s) lost the parameter.`,
    'toast.lost_and_warn_n': (lost, warn) => `Audit complete: ${lost} URL(s) lost the parameter · ${warn} to verify manually (possible JS cleanup).`,
    'toast.warn_n':          (n) => `Audit complete: ${n} URL(s) to verify manually (possible JS URL cleanup).`,
    'toast.all_survive':     'Audit complete: the parameter survived on every URL.',
    'toast.no_results_dl':   'No results to download.',

    // ── Footer ────────────────────────────────────────────────────
    'footer.tagline':        'Tracking parameter audit',
  },
};

/**
 * Obtiene la traducción de una clave. Si la traducción es una función,
 * la llama con los argumentos adicionales.
 * @param {string} key
 * @param {...any} args
 */
export function t(key, ...args) {
  const val = DICT[LANG]?.[key] ?? DICT.es?.[key] ?? key;
  return typeof val === 'function' ? val(...args) : val;
}

/**
 * Aplica traducciones a elementos del DOM marcados con data-i18n.
 * Llamar desde DOMContentLoaded en main.js.
 */
export function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    const val = t(key);
    if (val !== key) el.textContent = val;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    const val = t(key);
    if (val !== key) el.placeholder = val;
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    const val = t(key);
    if (val !== key) el.title = val;
  });
}
