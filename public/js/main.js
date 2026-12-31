'use strict';

import { t, applyI18n } from './modules/i18n.js';

const $ = (id) => document.getElementById(id);

// ════════════════════════════════════════════════════════════
//  TEMA CLARO / OSCURO
// ════════════════════════════════════════════════════════════
function initTheme() {
  const STORAGE_KEY = 'aptrackflow-theme';
  const btn = $('btn-theme');
  const sun = $('theme-icon-sun');
  const moon = $('theme-icon-moon');

  function apply(light) {
    document.body.classList.toggle('light', light);
    sun.style.display = light ? 'block' : 'none';
    moon.style.display = light ? 'none' : 'block';
    btn.title = light ? t('header.theme_to_dark') : t('header.theme_to_light');
  }

  apply(localStorage.getItem(STORAGE_KEY) === 'light');

  btn.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light');
    localStorage.setItem(STORAGE_KEY, isLight ? 'light' : 'dark');
    apply(isLight);
  });
}

// ════════════════════════════════════════════════════════════
//  IDIOMA ES / EN
// ════════════════════════════════════════════════════════════
function initLang() {
  const STORAGE_KEY = 'aptrackflow-lang';
  const btn = $('btn-lang');
  if (!btn) return;

  btn.textContent = t('header.lang_btn');
  btn.title = t('header.lang_title');
  btn.setAttribute('aria-label', t('header.lang_title'));

  btn.addEventListener('click', () => {
    const current = localStorage.getItem(STORAGE_KEY) || 'es';
    const next = current === 'es' ? 'en' : 'es';
    localStorage.setItem(STORAGE_KEY, next);
    location.reload();
  });
}

// ════════════════════════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════════════════════════
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  $('toast-msg').textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ════════════════════════════════════════════════════════════
//  OPCIONES AVANZADAS (collapse)
// ════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════
//  CAPACIDADES (¿hay navegador para verificar?)
// ════════════════════════════════════════════════════════════
const AUTO_KEY = 'aptrackflow-autoverify';

// Consulta al server si hay playwright-core + Chrome/Edge. Con refresh=true
// vuelve a comprobar (el usuario pudo haber instalado sin reiniciar el server).
async function loadCapabilities(refresh = false) {
  try {
    const r = await fetch(`/api/capabilities${refresh ? '?refresh=1' : ''}`);
    state.verif.cap = (await r.json()).navegador || { disponible: false, codigo: 'sin_navegador' };
  } catch {
    state.verif.cap = { disponible: false, codigo: 'sin_navegador', motivo: '' };
  }
  updateBrowserOption();
}

// Atajo de Opciones avanzadas: "verificar automáticamente las recomendadas".
function updateBrowserOption() {
  const cap = state.verif.cap;
  const chk = $('f-browser');
  const hint = $('f-browser-hint');
  const auto = localStorage.getItem(AUTO_KEY) === '1';
  if (cap?.disponible) {
    chk.disabled = false;
    chk.checked = auto;
    hint.textContent = t('config.browser_hint');
  } else {
    chk.disabled = true;
    chk.checked = false;
    hint.textContent = `${t('config.browser_na')}${cap?.motivo ? ` — ${cap.motivo}` : ''}`;
  }
  $('verify-auto').checked = auto && !!cap?.disponible;
}

function setAutoVerify(on) {
  localStorage.setItem(AUTO_KEY, on ? '1' : '0');
  $('f-browser').checked = on && !$('f-browser').disabled;
  $('verify-auto').checked = on;
}

function initAdvToggle() {
  const toggle = $('adv-toggle');
  const body = $('adv-body');
  toggle.addEventListener('click', () => {
    toggle.classList.toggle('open');
    body.classList.toggle('open');
  });
}

// ════════════════════════════════════════════════════════════
//  ESTADO DE LA AUDITORÍA
// ════════════════════════════════════════════════════════════
const state = {
  resultados: [],
  visitadas: 0,
  filtro: 'all',
  controller: null,
  urlAuditada: '',
  terminado: false, // llegó 'final' o 'error_fatal'
  ultimoForm: null, // config de la última auditoría (para /api/verify)
  verif: {
    cap: null,           // { disponible, codigo?, motivo? } según /api/capabilities
    seleccion: new Set(), // `original` de las filas elegidas para verificar
    corriendo: false,
    controller: null,
    descartado: false,   // el usuario eligió "Ahora no"
    colVisible: false,   // columna de checkboxes en la tabla
  },
};

function setRunning(running) {
  $('btn-start').disabled = running;
}

// Resumen consistente en vivo y al final: "perdido" incluye errores,
// redirects y limpieza JS (misma regla que usa el backend).
function contarEstado(resultados) {
  const lost = resultados.filter((r) => esPerdidoEfectivo(r)).length;
  return { ok: resultados.length - lost, lost };
}

function showCard(id, show) {
  $(id).classList.toggle('hidden', !show);
}

function setConfigError(msg) {
  const el = $('config-error');
  if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
  el.textContent = msg;
  el.classList.remove('hidden');
}

function readForm() {
  return {
    url: $('f-url').value.trim(),
    paramNombre: $('f-param-nombre').value.trim(),
    paramValor: $('f-param-valor').value.trim(),
    maxUrls: Number($('f-max-urls').value) || 30,
    delayMs: Number($('f-delay').value) || 0,
    timeoutMs: Number($('f-timeout').value) || 8000,
    verificarNavegador: $('f-browser').checked && !$('f-browser').disabled,
  };
}

function validate(form) {
  if (!form.url) return t('err.url_required');
  try {
    const u = new URL(form.url);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
  } catch {
    return t('err.url_invalid');
  }
  if (!form.paramNombre) return t('err.param_required');
  if (!form.paramValor) return t('err.value_required');
  return null;
}

// ════════════════════════════════════════════════════════════
//  LOG DE PROGRESO
// ════════════════════════════════════════════════════════════
function addLogRow(cls, url, meta) {
  const log = $('log');
  const row = document.createElement('div');
  row.className = `log-row ${cls}`;
  row.innerHTML = `<span class="log-dot"></span><span class="log-url mono">${escapeHtml(url || '')}</span><span class="log-meta">${escapeHtml(meta || '')}</span>`;
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ════════════════════════════════════════════════════════════
//  EJECUTAR AUDITORÍA (streaming NDJSON)
// ════════════════════════════════════════════════════════════
// Consume una respuesta NDJSON llamando a onEvento por cada línea JSON.
async function leerNdjson(res, onEvento) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lineas = buffer.split('\n');
    buffer = lineas.pop();
    for (const linea of lineas) {
      if (!linea.trim()) continue;
      let evt;
      try { evt = JSON.parse(linea); } catch { continue; /* línea corrupta */ }
      onEvento(evt);
    }
  }
}

async function runAudit(form) {
  state.controller?.abort(); // por si quedó una auditoría anterior en curso
  state.verif.controller?.abort();
  state.verif.corriendo = false;
  state.ultimoForm = form;
  state.terminado = false;
  setRunning(true);
  state.resultados = [];
  state.visitadas = 0;
  state.controller = new AbortController();
  state.urlAuditada = form.url;

  $('log').innerHTML = '';
  $('prog-visitadas').textContent = '0';
  $('prog-testeadas').textContent = '0';
  $('prog-ok').textContent = '0';
  $('prog-lost').textContent = '0';
  $('pbar').classList.add('indet');
  $('pbar').style.width = '';
  $('progress-status').textContent = t('progress.crawling');
  $('btn-cancel').classList.remove('hidden');

  showCard('c-progress', true);
  showCard('c-results', false);

  let res;
  try {
    res = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
      signal: state.controller.signal,
    });
  } catch (err) {
    if (err.name !== 'AbortError') {
      toast(t('toast.connect_error'));
      showCard('c-progress', false);
    }
    setRunning(false);
    return;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    setConfigError(data.error || t('toast.start_error'));
    showCard('c-progress', false);
    setRunning(false);
    return;
  }

  try {
    await leerNdjson(res, handleEvent);
  } catch (err) {
    if (err.name !== 'AbortError') toast(t('toast.connection_lost'));
  }

  // Si el stream terminó sin 'final'/'error_fatal' (y no fue por cancelar),
  // la conexión se cortó: no dejar la UI "colgada" en progreso.
  if (!state.terminado && !state.controller.signal.aborted) {
    toast(t('toast.connection_lost'));
    $('pbar').classList.remove('indet');
    $('btn-cancel').classList.add('hidden');
    showCard('c-progress', false);
    if (state.resultados.length) renderResults();
  }
  setRunning(false);
}

function handleEvent(evt) {
  switch (evt.tipo) {
    case 'fuente':
      $('progress-status').textContent = `${t('progress.testing')} (${evt.total} URLs)`;
      break;
    case 'crawl':
      state.visitadas = evt.visitadas;
      $('prog-visitadas').textContent = evt.visitadas;
      addLogRow('', evt.url, t('log.crawling'));
      break;
    case 'navegador':
      $('progress-status').textContent = `${t('progress.browser')} (${evt.indice}/${evt.total})`;
      addLogRow('', evt.url, t('log.browser'));
      break;
    case 'navegador_no_disponible':
      addLogRow('warn', '', `${t('log.browser_na')}${evt.motivo ? `: ${evt.motivo}` : ''}`);
      break;
    case 'test_navegador': {
      // Reemplaza la fila HTTP por la versión medida con navegador.
      aplicarTestNavegador(evt);
      const { ok, lost } = contarEstado(state.resultados);
      $('prog-ok').textContent = ok;
      $('prog-lost').textContent = lost;
      break;
    }
    case 'error_crawl':
      addLogRow('warn', evt.url, evt.error || t('log.error'));
      break;
    case 'fallback_curl':
      addLogRow('', evt.url, t('log.curl_fallback'));
      break;
    case 'test': {
      state.resultados.push(evt);
      $('prog-testeadas').textContent = state.resultados.length;
      const { ok, lost } = contarEstado(state.resultados);
      $('prog-ok').textContent = ok;
      $('prog-lost').textContent = lost;
      const bien = !esPerdidoEfectivo(evt);
      addLogRow(bien ? 'ok' : 'err', evt.original, bien ? t('log.survives') : t('log.lost'));
      break;
    }
    case 'error_test': {
      state.resultados.push({ ...evt, sobrevive: false, esError: true });
      $('prog-testeadas').textContent = state.resultados.length;
      $('prog-ok').textContent = contarEstado(state.resultados).ok;
      $('prog-lost').textContent = contarEstado(state.resultados).lost;
      addLogRow('warn', evt.original, evt.error || t('log.error'));
      break;
    }
    case 'final':
      state.terminado = true;
      $('pbar').classList.remove('indet');
      $('pbar').style.width = '100%';
      $('progress-status').textContent = t('progress.done');
      $('btn-cancel').classList.add('hidden');
      renderResults();
      break;
    case 'error_fatal':
      state.terminado = true;
      setConfigError(evt.error || t('toast.fatal_error'));
      $('btn-cancel').classList.add('hidden');
      showCard('c-progress', false);
      break;
  }
}

// ════════════════════════════════════════════════════════════
//  RESULTADOS
// ════════════════════════════════════════════════════════════
// Reemplaza una fila por su versión medida con navegador.
function aplicarTestNavegador(evt) {
  const i = state.resultados.findIndex((r) => r.original === evt.original);
  if (i !== -1) state.resultados[i] = { ...evt, esError: !!evt.error };
  state.verif.seleccion.delete(evt.original);
}

// Resumen calculado siempre desde state.resultados (única fuente de verdad):
// sirve igual tras la auditoría HTTP que tras verificar con navegador.
function renderSummary() {
  const rs = state.resultados;
  const total = rs.length;
  const { ok, lost } = contarEstado(rs);
  const redir = rs.filter((r) => r.redirigida === true).length;
  const warn = rs.filter((r) => r.posibleLimpiezaJs === true).length;
  const verified = rs.filter((r) => r.verificadoEnNavegador).length;
  const pct = total ? Math.round((ok / total) * 100) : 0;

  $('results-status').textContent = total
    ? t('results.retention', pct) + (verified ? ` · ${t('results.verified', verified, total)}` : '')
    : t('results.no_data');
  $('sum-box').innerHTML = `
    <div class="sum-item"><span class="sum-n">${total}</span><span class="sum-l">${t('sum.tested')}</span></div>
    <div class="sum-item"><span class="sum-n acc">${ok}</span><span class="sum-l">${t('sum.survive')}</span></div>
    <div class="sum-item"><span class="sum-n redc">${lost}</span><span class="sum-l">${t('sum.lost')}</span></div>
    <div class="sum-item"><span class="sum-n dim">${redir}</span><span class="sum-l">${t('sum.redirect')}</span></div>
    <div class="sum-item"><span class="sum-n" style="color:var(--warn)">${warn}</span><span class="sum-l">${t('sum.warn')}</span></div>
    <div class="sum-item"><span class="sum-n dim">${pct}%</span><span class="sum-l">${t('sum.retention')}</span></div>
  `;
  return { total, lost, warn };
}

function renderResults() {
  showCard('c-results', true);
  const { total, lost, warn } = renderSummary();

  state.filtro = 'all';
  document.querySelectorAll('.fb').forEach((b) => b.classList.toggle('on', b.dataset.filter === 'all'));

  // Selección por defecto de la verificación con navegador
  state.verif.descartado = false;
  state.verif.seleccion = new Set(
    pendientes().filter((r) => CATEGORIAS_DEFAULT.has(r.categoriaVerif)).map((r) => r.original)
  );
  $('verify-progress').textContent = '';
  renderVerifyPanel();
  renderTable();

  if (!total) toast(t('toast.no_urls'));
  else if (lost > 0 && warn > 0) toast(t('toast.lost_and_warn_n', lost, warn));
  else if (lost > 0) toast(t('toast.lost_n', lost));
  else if (warn > 0) toast(t('toast.warn_n', warn));
  else toast(t('toast.all_survive'));
}

// ════════════════════════════════════════════════════════════
//  VERIFICACIÓN CON NAVEGADOR — selección y ejecución
// ════════════════════════════════════════════════════════════
const CATEGORIAS = ['recomendada', 'bloqueo', 'error_real', 'perdida_http'];
const CATEGORIAS_DEFAULT = new Set(['recomendada', 'bloqueo']);
const SEG_POR_URL = 2;

// Filas que todavía se pueden verificar con navegador.
function pendientes() {
  return state.resultados.filter((r) => r.categoriaVerif && !r.verificadoEnNavegador);
}

function renderNA() {
  const cap = state.verif.cap || {};
  const msg = cap.codigo === 'sin_libreria' ? t('verify.na_lib')
    : cap.codigo === 'sin_navegador' ? t('verify.na_browser')
    : `${t('verify.na_generic')}${cap.motivo ? ` ${cap.motivo}` : ''}`;
  $('verify-na-msg').textContent = msg;
  $('verify-cmd-box').classList.toggle('hidden', cap.codigo !== 'sin_libreria');
}

function renderVerifyPanel() {
  const v = state.verif;
  const cap = v.cap;
  const hayResultados = !$('c-results').classList.contains('hidden');
  const pend = pendientes();
  const nada = !hayResultados || !cap || (pend.length === 0 && !v.corriendo);
  const disp = !!cap?.disponible;

  const mostrarPanel = !nada && !v.descartado && disp;
  const mostrarNA = !nada && !v.descartado && !disp;
  const mostrarBoton = !nada && v.descartado && !v.corriendo;

  $('verify-panel').classList.toggle('hidden', !mostrarPanel);
  $('verify-na').classList.toggle('hidden', !mostrarNA);
  $('btn-verify-open').classList.toggle('hidden', !mostrarBoton);
  v.colVisible = mostrarPanel;
  $('th-sel').classList.toggle('hidden', !v.colVisible);
  if (mostrarNA) renderNA();
  if (!mostrarPanel) return;

  // Grupos por categoría (solo los que tienen filas pendientes)
  $('verify-groups').innerHTML = CATEGORIAS.map((cat) => {
    const filas = pend.filter((r) => r.categoriaVerif === cat);
    if (!filas.length) return '';
    return `<label class="verify-group"><input type="checkbox" data-cat="${cat}" ${v.corriendo ? 'disabled' : ''}>
      <span>${escapeHtml(t(`verify.group.${cat}`))}</span><span class="vg-n">(${filas.length})</span></label>`;
  }).join('');
  $('verify-groups').querySelectorAll('input[data-cat]').forEach((cb) => {
    const filas = pend.filter((r) => r.categoriaVerif === cb.dataset.cat);
    const n = filas.filter((r) => v.seleccion.has(r.original)).length;
    cb.checked = n === filas.length;
    cb.indeterminate = n > 0 && n < filas.length;
  });

  const n = pend.filter((r) => v.seleccion.has(r.original)).length;
  const secs = n * SEG_POR_URL;
  $('verify-summary').textContent = t('verify.selected', n, secs) + (n >= 30 ? t('verify.long', Math.ceil(secs / 60)) : '');
  $('verify-start').textContent = t('verify.start', n);
  $('verify-start').disabled = v.corriendo || n === 0;
  $('verify-cancel').classList.toggle('hidden', !v.corriendo);
  ['verify-sel-all', 'verify-sel-none', 'verify-sel-rec', 'verify-dismiss'].forEach((id) => { $(id).disabled = v.corriendo; });
}

function seleccionar(predicado) {
  const v = state.verif;
  v.seleccion = new Set(pendientes().filter(predicado).map((r) => r.original));
  renderVerifyPanel();
  renderTable();
}

async function runVerify() {
  const v = state.verif;
  if (v.corriendo || !state.ultimoForm) return;
  const elegidos = pendientes().filter((r) => v.seleccion.has(r.original));
  if (!elegidos.length) { toast(t('verify.none_selected')); return; }

  const f = state.ultimoForm;
  v.corriendo = true;
  v.controller = new AbortController();
  let fallaron = 0;
  $('verify-progress').textContent = t('verify.running', 0, elegidos.length);
  renderVerifyPanel();
  renderTable();

  const terminar = (resumen) => {
    const cancelada = v.controller?.signal.aborted;
    v.corriendo = false;
    v.controller = null;
    renderSummary();
    $('verify-progress').textContent = cancelada ? t('verify.cancelled') : '';
    renderVerifyPanel();
    renderTable();
    if (resumen && !cancelada) {
      toast(t('verify.done', resumen.verificadas, resumen.cambiaron));
      if (fallaron) setTimeout(() => toast(t('verify.failed', fallaron)), 3400);
    }
  };

  let res;
  try {
    res = await fetch('/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paramNombre: f.paramNombre, paramValor: f.paramValor,
        timeoutMs: f.timeoutMs, delayMs: f.delayMs, resultados: elegidos,
      }),
      signal: v.controller.signal,
    });
  } catch (err) {
    if (err.name !== 'AbortError') toast(t('toast.connect_error'));
    return terminar(null);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    toast(data.error || t('toast.start_error'));
    return terminar(null);
  }

  let resumen = null;
  try {
    await leerNdjson(res, (e) => {
      if (e.tipo === 'navegador') {
        $('verify-progress').textContent = t('verify.running', e.indice, e.total);
      } else if (e.tipo === 'test_navegador') {
        if (e.errorNavegador) fallaron++;
        aplicarTestNavegador(e);
        renderSummary();
        renderTable();
      } else if (e.tipo === 'navegador_no_disponible') {
        v.cap = { disponible: false, codigo: 'sin_navegador', motivo: e.motivo };
        updateBrowserOption();
      } else if (e.tipo === 'final_verificacion') {
        resumen = e;
      } else if (e.tipo === 'error_fatal') {
        toast(e.error || t('toast.fatal_error'));
      }
    });
  } catch (err) {
    if (err.name !== 'AbortError') toast(t('toast.connection_lost'));
  }
  terminar(resumen);
}

async function recheckCapabilities() {
  const status = $('verify-na-status');
  status.textContent = '…';
  await loadCapabilities(true);
  if (state.verif.cap?.disponible) {
    state.verif.seleccion = new Set(
      pendientes().filter((r) => CATEGORIAS_DEFAULT.has(r.categoriaVerif)).map((r) => r.original)
    );
    status.textContent = '';
    toast(t('verify.now_ok'));
  } else {
    status.textContent = t('verify.still_na');
  }
  renderVerifyPanel();
  renderTable();
}

function initVerify() {
  const v = state.verif;
  $('verify-groups').addEventListener('change', (e) => {
    const cat = e.target.dataset?.cat;
    if (!cat) return;
    for (const r of pendientes().filter((x) => x.categoriaVerif === cat)) {
      if (e.target.checked) v.seleccion.add(r.original); else v.seleccion.delete(r.original);
    }
    renderVerifyPanel();
    renderTable();
  });
  $('results-body').addEventListener('change', (e) => {
    if (!e.target.classList.contains('row-sel')) return;
    const url = e.target.dataset.url;
    if (e.target.checked) v.seleccion.add(url); else v.seleccion.delete(url);
    renderVerifyPanel();
  });
  $('verify-sel-all').addEventListener('click', () => seleccionar(() => true));
  $('verify-sel-none').addEventListener('click', () => seleccionar(() => false));
  $('verify-sel-rec').addEventListener('click', () => seleccionar((r) => r.categoriaVerif === 'recomendada'));
  $('verify-start').addEventListener('click', runVerify);
  $('verify-cancel').addEventListener('click', () => v.controller?.abort());
  const descartar = () => { v.descartado = true; renderVerifyPanel(); renderTable(); };
  $('verify-dismiss').addEventListener('click', descartar);
  $('verify-na-dismiss').addEventListener('click', descartar);
  $('btn-verify-open').addEventListener('click', () => { v.descartado = false; renderVerifyPanel(); renderTable(); });
  $('verify-recheck').addEventListener('click', recheckCapabilities);
  $('verify-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('npm install'); } catch { /* sin permiso de portapapeles */ }
    $('verify-copy').textContent = t('verify.copied');
    setTimeout(() => { $('verify-copy').textContent = t('verify.copy'); }, 1500);
  });
  $('verify-auto').addEventListener('change', (e) => setAutoVerify(e.target.checked));
  $('f-browser').addEventListener('change', (e) => setAutoVerify(e.target.checked));
}

// "Perdido efectivo": no sobrevive a nivel HTTP, o hubo redirect real, o se
// detectó limpieza de URL por JS — en los tres casos el parámetro no llega
// intacto, aunque el chequeo HTTP puro por sí solo diga "sobrevive".
function esPerdidoEfectivo(r) {
  return !r.sobrevive || r.redirigida === true || r.posibleLimpiezaJs === true;
}

function renderTable() {
  const body = $('results-body');
  const rows = state.resultados.filter((r) => {
    if (state.filtro === 'ok') return !r.esError && !esPerdidoEfectivo(r);
    if (state.filtro === 'lost') return esPerdidoEfectivo(r);
    if (state.filtro === 'err') return !!r.esError;
    if (state.filtro === 'redir') return r.redirigida === true;
    if (state.filtro === 'warn') return r.posibleLimpiezaJs === true;
    return true;
  });

  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="8"><div class="empty"><div class="empty-ico">◌</div><div class="empty-msg">${t('empty.no_filter')}</div></div></td></tr>`;
    return;
  }

  body.innerHTML = rows.map((r, i) => {
    const badgeBase = r.esError
      ? `<span class="badge badge-err">${t('badge.error')}</span>`
      : !esPerdidoEfectivo(r)
        ? `<span class="badge badge-ok">${t('badge.survive')}</span>`
        : `<span class="badge badge-lost">${t('badge.lost')}</span>`;
    const badge = badgeBase + (r.verificadoEnNavegador ? `<span class="badge badge-ver" title="${escapeHtml(t('verify.title'))}">${t('badge.verified')}</span>` : '');
    const puedeElegir = !!r.categoriaVerif && !r.verificadoEnNavegador;
    const selCell = state.verif.colVisible
      ? `<td class="col-sel"><input type="checkbox" class="row-sel" data-url="${escapeHtml(r.original)}" ${state.verif.seleccion.has(r.original) ? 'checked' : ''} ${(!puedeElegir || state.verif.corriendo) ? 'disabled' : ''}></td>`
      : '';
    const redirBadge = r.redirigida === true
      ? `<span class="badge badge-lost">${t('badge.yes')}</span>`
      : r.redirigida === false
        ? `<span class="badge badge-ok">${t('badge.no')}</span>`
        : '<span class="t-dim">—</span>';
    const jsWarnBadge = r.posibleLimpiezaJs
      ? `<span class="badge badge-warn" title="${escapeHtml(t(r.verificadoEnNavegador ? 'badge.warn_title_measured' : 'badge.warn_title'))}">${t('badge.yes')}</span>`
      : r.esError
        ? '<span class="t-dim">—</span>'
        : `<span class="badge badge-ok">${t('badge.no')}</span>`;
    // Si se detectó limpieza JS, mostramos directamente la URL estimada
    // (sin el parámetro) en vez de la URL cruda que devolvió el servidor —
    // es lo que realmente va a ver el usuario en la barra de direcciones.
    const finalUrlMostrada = r.finalEstimadoTrasJs || r.final || r.error || '—';
    const esEstimada = !!r.finalEstimadoTrasJs && !r.verificadoEnNavegador; // medida con navegador ≠ estimada
    const finalUrlClase = esEstimada ? 'mono t-url t-estimate' : 'mono t-url';
    const finalUrlTitle = esEstimada
      ? `${t('table.js_estimated_title')}\n\n${t('table.js_estimated', r.finalEstimadoTrasJs)}\n${t('table.url_final')} (HTTP): ${r.final || ''}`
      : (r.final || '');
    return `
      <tr>
        ${selCell}
        <td class="mono t-dim">${i + 1}</td>
        <td>${badge}</td>
        <td class="mono t-url" title="${escapeHtml(r.original)}">${escapeHtml(r.original)}</td>
        <td class="${finalUrlClase}" title="${escapeHtml(finalUrlTitle)}">${escapeHtml(finalUrlMostrada)}</td>
        <td>${redirBadge}</td>
        <td>${jsWarnBadge}</td>
        <td class="mono">${r.status ?? '—'}</td>
      </tr>
    `;
  }).join('');
}

// ════════════════════════════════════════════════════════════
//  EXPORTAR CSV
// ════════════════════════════════════════════════════════════
function csvEscape(valor) {
  const s = String(valor ?? '');
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function resultadosACsv(resultados) {
  const encabezado = [
    '#', t('table.status'), t('table.url_original'), t('table.url_final'),
    t('table.redirects'), t('table.js_warn'), t('table.http_status'), t('table.verified_csv'),
  ];
  const filas = resultados.map((r, i) => {
    const estado = r.esError ? t('badge.error') : !esPerdidoEfectivo(r) ? t('badge.survive') : t('badge.lost');
    const redirige = r.redirigida === true ? t('badge.yes') : r.redirigida === false ? t('badge.no') : '';
    const limpiezaJs = r.esError ? '' : r.posibleLimpiezaJs ? t('badge.yes') : t('badge.no');
    // Si hay limpieza JS detectada, se exporta la URL estimada (sin el
    // parámetro) en vez de la URL cruda del chequeo HTTP — misma lógica
    // que la tabla, misma columna.
    const finalMostrado = r.finalEstimadoTrasJs || r.final || r.error || '';
    const verificada = r.verificadoEnNavegador ? t('badge.yes') : t('badge.no');
    return [i + 1, estado, r.original, finalMostrado, redirige, limpiezaJs, r.status ?? '', verificada].map(csvEscape).join(',');
  });
  return [encabezado.join(','), ...filas].join('\r\n');
}

function nombreArchivoCsv() {
  let host = 'auditoria';
  try { host = new URL(state.urlAuditada).hostname || host; } catch { /* usar default */ }
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  const fecha = `${yy}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const hora = `${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${host}_${fecha}-${hora}.csv`;
}

function descargarCsv() {
  if (!state.resultados.length) { toast(t('toast.no_results_dl')); return; }
  const csv = '﻿' + resultadosACsv(state.resultados); // BOM: acentos correctos al abrir en Excel
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivoCsv();
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function initFilters() {
  document.querySelectorAll('.fb').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.fb').forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
      state.filtro = btn.dataset.filter;
      renderTable();
    });
  });
}

// ════════════════════════════════════════════════════════════
//  INIT
// ════════════════════════════════════════════════════════════
function initForm() {
  $('btn-start').addEventListener('click', () => {
    setConfigError(null);
    const form = readForm();
    const err = validate(form);
    if (err) { setConfigError(err); return; }
    runAudit(form);
  });

  $('btn-cancel').addEventListener('click', () => {
    state.controller?.abort();
    showCard('c-progress', false);
    setRunning(false);
  });

  $('btn-new-audit').addEventListener('click', () => {
    state.verif.controller?.abort();
    state.verif.corriendo = false;
    showCard('c-results', false);
    showCard('c-progress', false);
  });

  $('btn-download-csv').addEventListener('click', descargarCsv);
}

applyI18n();
initTheme();
initLang();
initAdvToggle();
initFilters();
initVerify();
loadCapabilities();
initForm();
