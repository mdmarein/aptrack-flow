#!/bin/bash
# ─────────────────────────────────────────────────────────────
#  APTrack-Flow — Crea el lanzador con ícono en Linux
#
#  Uso:
#    bash tools/make-linux-launcher.sh              instalar
#    bash tools/make-linux-launcher.sh --uninstall  desinstalar
#
#  Qué hace:
#    1. Copia el ícono en ~/.local/share/icons/hicolor/…/aptrack-flow.png
#    2. Crea ~/.local/share/applications/aptrack-flow.desktop
#       (aparece en el menú de aplicaciones, escritorio GNOME/KDE/XFCE/…)
#    3. Copia el lanzador al escritorio si existe la carpeta
#
#  No requiere sudo: todo se instala en tu carpeta de usuario.
#  Sin probar en una distribución Linux real por el autor (desarrollado en Mac).
# ─────────────────────────────────────────────────────────────

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ICONSET="$SCRIPT_DIR/icons/APTrack-flow.iconset"

DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
APPS_DIR="$DATA_HOME/applications"
ICONS_DIR="$DATA_HOME/icons/hicolor"
DESKTOP_FILE="$APPS_DIR/aptrack-flow.desktop"
ICON_SIZES="64 128 256 512"

# Carpeta del escritorio del usuario (según el idioma: Desktop, Escritorio, …)
carpeta_escritorio() {
  local d=""
  if command -v xdg-user-dir &> /dev/null; then d="$(xdg-user-dir DESKTOP 2>/dev/null)"; fi
  if [ -z "$d" ] || [ "$d" = "$HOME" ]; then
    for c in "$HOME/Desktop" "$HOME/Escritorio"; do
      if [ -d "$c" ]; then d="$c"; break; fi
    done
  fi
  [ -d "$d" ] && [ "$d" != "$HOME" ] && echo "$d"
  return 0
}

refrescar_caches() {
  if command -v update-desktop-database &> /dev/null; then update-desktop-database "$APPS_DIR" 2>/dev/null || true; fi
  if command -v gtk-update-icon-cache &> /dev/null; then gtk-update-icon-cache -q -t "$ICONS_DIR" 2>/dev/null || true; fi
}

# ── Desinstalar ───────────────────────────────────────────────
if [ "${1:-}" = "--uninstall" ]; then
  echo "🗑  Desinstalando el lanzador de APTrack-Flow..."
  rm -f "$DESKTOP_FILE"
  for size in $ICON_SIZES; do rm -f "$ICONS_DIR/${size}x${size}/apps/aptrack-flow.png"; done
  ESC="$(carpeta_escritorio)"
  if [ -n "$ESC" ]; then rm -f "$ESC/aptrack-flow.desktop"; fi
  refrescar_caches
  echo "✅ Listo. (La carpeta del proyecto no se toca.)"
  exit 0
fi

# ── Verificaciones ────────────────────────────────────────────
if [ "$(uname -s)" != "Linux" ]; then
  echo "⚠️  Este script es solo para Linux."
  echo "   Mac:     bash tools/make-mac-app.sh"
  echo "   Windows: tools/make-win-shortcut.bat"
  exit 1
fi

if [ ! -f "$PROJECT_DIR/start.sh" ]; then
  echo "❌ No encuentro start.sh en $PROJECT_DIR"
  exit 1
fi

if ! command -v node &> /dev/null; then
  echo "⚠️  Node.js no está instalado: el lanzador se crea igual, pero la app no va a arrancar hasta que lo instales (https://nodejs.org)."
fi

echo "📦 Creando el lanzador de APTrack-Flow..."

# ── Íconos ────────────────────────────────────────────────────
for size in $ICON_SIZES; do
  src="$ICONSET/icon_${size}x${size}.png"
  if [ -f "$src" ]; then
    mkdir -p "$ICONS_DIR/${size}x${size}/apps"
    cp "$src" "$ICONS_DIR/${size}x${size}/apps/aptrack-flow.png"
  fi
done

# ── Archivo .desktop ──────────────────────────────────────────
# En el campo Exec la ruta va entre comillas dobles y hay que escapar
# \ " ` $ con barra invertida (y duplicar %). Además, el archivo .desktop
# aplica antes su propio escape de strings, donde la barra invertida también
# se duplica: por eso al final se duplican todas las barras (ver la
# especificación Desktop Entry, clave Exec).
RUTA_START="$PROJECT_DIR/start.sh"
ESCAPADA="${RUTA_START//\\/\\\\}"
ESCAPADA="${ESCAPADA//\"/\\\"}"
ESCAPADA="${ESCAPADA//\`/\\\`}"
ESCAPADA="${ESCAPADA//\$/\\\$}"
ESCAPADA="${ESCAPADA//%/%%}"
ESCAPADA="${ESCAPADA//\\/\\\\}"
PATH_ESCAPADO="${PROJECT_DIR//\\/\\\\}"

mkdir -p "$APPS_DIR"
cat > "$DESKTOP_FILE" << DESKTOP
[Desktop Entry]
Type=Application
Version=1.0
Name=APTrack Flow
GenericName=Tracking Param Audit
Comment=Auditoría de supervivencia de parámetros de tracking
Exec=bash "$ESCAPADA"
Path=$PATH_ESCAPADO
Icon=aptrack-flow
Terminal=true
Categories=Network;Development;
Keywords=tracking;gclid;utm;audit;seo;
StartupNotify=false
DESKTOP
chmod 644 "$DESKTOP_FILE"

if command -v desktop-file-validate &> /dev/null; then
  desktop-file-validate "$DESKTOP_FILE" || echo "⚠️  desktop-file-validate reportó avisos (revisalos arriba)."
fi

# ── Copia en el escritorio ────────────────────────────────────
ESC="$(carpeta_escritorio)"
if [ -n "$ESC" ]; then
  cp "$DESKTOP_FILE" "$ESC/aptrack-flow.desktop"
  chmod +x "$ESC/aptrack-flow.desktop"
  # GNOME exige marcar el lanzador como "de confianza" (si no, pide permiso)
  if command -v gio &> /dev/null; then
    gio set "$ESC/aptrack-flow.desktop" metadata::trusted true 2>/dev/null || true
  fi
fi

refrescar_caches

echo ""
echo "✅ Listo."
echo "   • Menú de aplicaciones: buscá \"APTrack Flow\""
if [ -n "$ESC" ]; then
  echo "   • Escritorio: $ESC/aptrack-flow.desktop"
  echo "     Si el ícono aparece con un candado o no abre: clic derecho → \"Permitir ejecución\" / \"Allow Launching\""
fi
echo ""
echo "   Se abre una ventana de terminal con el servidor (es normal: ahí ves los errores)."
echo "   Para detener la app, cerrá esa ventana o presioná Ctrl+C."
echo "   Si movés la carpeta del proyecto, volvé a correr este script."
echo "   Para desinstalar: bash tools/make-linux-launcher.sh --uninstall"
