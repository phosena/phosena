#!/usr/bin/env bash
# Hardware check for macOS and Linux. Prints one JSON object. Changes nothing.
# Run: bash scripts/specs.sh
set -u

ver() { command -v "$1" >/dev/null 2>&1 && "$@" 2>&1 | head -n1 | tr -d '"' || echo ""; }
q() { if [ -z "$1" ]; then printf 'null'; else printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"; fi; }
n() { if [ -z "$1" ]; then printf 'null'; else printf '%s' "$1"; fi; }
gb() { awk -v b="$1" 'BEGIN { if (b == "") print ""; else printf "%.1f", b / 1073741824 }'; }

OS="$(uname -s)"
GPUS="[]"
UNIFIED=false
LAPTOP=false
ON_BATT=false
CAMS=""
MICS=""

if [ "$OS" = "Darwin" ]; then
  SYSTEM="macOS"
  OSNAME="macOS $(sw_vers -productVersion 2>/dev/null)"
  CPU="$(sysctl -n machdep.cpu.brand_string 2>/dev/null)"
  CORES="$(sysctl -n hw.physicalcpu 2>/dev/null)"
  THREADS="$(sysctl -n hw.logicalcpu 2>/dev/null)"
  RAM="$(gb "$(sysctl -n hw.memsize 2>/dev/null)")"
  PAGES_FREE="$(vm_stat 2>/dev/null | awk '/Pages free/ {gsub("\\.","",$3); print $3}')"
  PAGE="$(sysctl -n hw.pagesize 2>/dev/null)"
  RAMFREE="$(gb "$(( ${PAGES_FREE:-0} * ${PAGE:-4096} ))")"
  if [ "$(uname -m)" = "arm64" ]; then
    UNIFIED=true
    GPUS="[{\"name\": $(q "Apple GPU ($CPU)"), \"vram_gb\": null, \"vram_free_gb\": null, \"integrated\": false}]"
  fi
  DISK="$(df -k / | awk 'NR==2 {printf "%.1f", $4/1048576}')"
  pmset -g batt 2>/dev/null | grep -q "InternalBattery" && LAPTOP=true
  pmset -g batt 2>/dev/null | grep -q "Battery Power" && ON_BATT=true
  system_profiler SPCameraDataType 2>/dev/null | grep -q "Model ID" && CAMS="camera"
  system_profiler SPAudioDataType 2>/dev/null | grep -qi "Input" && MICS="microphone"
else
  SYSTEM="Linux"
  OSNAME="$( (. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME") || uname -sr)"
  CPU="$(awk -F: '/model name/ {print $2; exit}' /proc/cpuinfo | sed 's/^ *//')"
  CORES="$(lscpu 2>/dev/null | awk -F: '/^Core\(s\) per socket/ {c=$2} /^Socket\(s\)/ {s=$2} END {if (c && s) print c*s}' | tr -d ' ')"
  THREADS="$(nproc 2>/dev/null)"
  RAM="$(awk '/MemTotal/ {printf "%.1f", $2/1048576}' /proc/meminfo)"
  RAMFREE="$(awk '/MemAvailable/ {printf "%.1f", $2/1048576}' /proc/meminfo)"
  DISK="$(df -k / | awk 'NR==2 {printf "%.1f", $4/1048576}')"
  if command -v nvidia-smi >/dev/null 2>&1; then
    GPUS="[$(nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader,nounits 2>/dev/null \
      | awk -F', ' '{printf "%s{\"name\": \"%s\", \"vram_gb\": %.1f, \"vram_free_gb\": %.1f, \"integrated\": false}", (NR>1?", ":""), $1, $2/1024, $3/1024}')]"
  elif command -v lspci >/dev/null 2>&1; then
    GPUS="[$(lspci 2>/dev/null | grep -Ei 'vga|3d|display' | sed 's/.*: //' \
      | awk '{gsub(/"/, ""); i = ($0 ~ /Intel|Radeon (Vega|Graphics)/) ? "true" : "false"; printf "%s{\"name\": \"%s\", \"vram_gb\": null, \"vram_free_gb\": null, \"integrated\": %s}", (NR>1?", ":""), $0, i}')]"
  fi
  ls /sys/class/power_supply/ 2>/dev/null | grep -qi '^BAT' && LAPTOP=true
  grep -qi "Discharging" /sys/class/power_supply/BAT*/status 2>/dev/null && ON_BATT=true
  ls /dev/video* >/dev/null 2>&1 && CAMS="camera"
  command -v arecord >/dev/null 2>&1 && arecord -l 2>/dev/null | grep -q "card" && MICS="microphone"
fi

DISK_PROJ="$(df -k . | awk 'NR==2 {printf "%.1f", $4/1048576}')"
# Models already loaded in Ollama (maybe by another program); raw JSON list or null
LOADED="null"
if command -v curl >/dev/null 2>&1; then
  PSJ="$(curl -s -m 3 http://127.0.0.1:11434/api/ps 2>/dev/null)"
  case "$PSJ" in *'"models"'*) LOADED="$(printf '%s' "$PSJ" | sed 's/^{"models"://; s/}$//')" ;; esac
fi
# Models already downloaded; raw JSON list or null
PULLED="null"
if command -v curl >/dev/null 2>&1; then
  TGJ="$(curl -s -m 3 http://127.0.0.1:11434/api/tags 2>/dev/null)"
  case "$TGJ" in *'"models"'*) PULLED="$(printf '%s' "$TGJ" | sed 's/^{"models"://; s/}$//')" ;; esac
fi

PY="$(ver python3 --version)"
NODE="$(ver node --version)"
OLLAMA="$(ver ollama --version)"
GIT="$(ver git --version)"

cat <<EOF
{
  "system": $(q "$SYSTEM"),
  "os": $(q "$OSNAME"),
  "cpu": $(q "$CPU"),
  "cores": $(n "$CORES"),
  "threads": $(n "$THREADS"),
  "ram_gb": $(n "$RAM"),
  "ram_free_gb": $(n "$RAMFREE"),
  "gpus": $GPUS,
  "unified_memory": $UNIFIED,
  "disk_free_gb": $(n "$DISK"),
  "disk_free_gb_project": $(n "$DISK_PROJ"),
  "loaded_models": $LOADED,
  "pulled_models": $PULLED,
  "laptop": $LAPTOP,
  "on_battery": $ON_BATT,
  "cameras": [$( [ -n "$CAMS" ] && q "$CAMS")],
  "microphones": [$( [ -n "$MICS" ] && q "$MICS")],
  "python": $(q "$PY"),
  "node": $(q "$NODE"),
  "ollama": $(q "$OLLAMA"),
  "git": $(q "$GIT")
}
EOF
