#!/usr/bin/env bash
# Hardware check for macOS and Linux. Prints one JSON object. Changes nothing.
# Run: bash scripts/specs.sh
set -u
export LC_ALL=C # English output and a dot in numbers, whatever the system language is

q() { if [ -z "$1" ]; then printf 'null'; else printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"; fi; }
n() { if [ -z "$1" ]; then printf 'null'; else printf '%s' "$1"; fi; }
gb() { awk -v b="$1" 'BEGIN { if (b == "") print ""; else printf "%.1f", b / 1073741824 }'; }

OS="$(uname -s)"
GPUS=""
UNIFIED=false
LAPTOP=false
ON_BATT=false
ANIM="" # "false" when the system asks apps to keep still
CAMS=""
MICS=""

# A Mac without Apple's command line tools has only placeholders for python3 and git.
# Running one opens an install window, so it counts as "not installed".
placeholder() {
  [ "$OS" = "Darwin" ] && [ "$(command -v "$1")" = "/usr/bin/$1" ] || return 1
  TOOLS="$(xcode-select -p 2>/dev/null)"
  [ -z "$TOOLS" ] || [ ! -x "$TOOLS/usr/bin/$1" ]
}
ver() {
  if command -v "$1" >/dev/null 2>&1 && ! placeholder "$1"; then "$@" 2>/dev/null | head -n1 | tr -d '"'; fi
}

if [ "$OS" = "Darwin" ]; then
  SYSTEM="macOS"
  OSNAME="macOS $(sw_vers -productVersion 2>/dev/null)"
  CPU="$(sysctl -n machdep.cpu.brand_string 2>/dev/null)"
  CORES="$(sysctl -n hw.physicalcpu 2>/dev/null)"
  THREADS="$(sysctl -n hw.logicalcpu 2>/dev/null)"
  RAM="$(gb "$(sysctl -n hw.memsize 2>/dev/null)")"
  # Free for a new program = free + speculative + inactive pages. macOS keeps "free" alone
  # close to zero on purpose, because it fills unused memory with its file cache.
  RAMFREE="$(vm_stat 2>/dev/null | awk '
    /page size of/ { for (i = 1; i < NF; i++) if ($i == "of") size = $(i + 1) }
    /^Pages (free|speculative|inactive):/ { pages += $NF }
    END { if (pages) printf "%.1f", pages * (size ? size : 4096) / 1073741824 }')"
  # hw.optional.arm64 also says 1 when the agent itself runs as an Intel program (Rosetta).
  # On an Intel Mac the list stays empty: models run on the CPU there.
  if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = "1" ] || [ "$(uname -m)" = "arm64" ]; then
    UNIFIED=true
    GPUS="{\"name\": $(q "Apple GPU ($CPU)"), \"vram_gb\": null, \"vram_free_gb\": null, \"integrated\": false}"
  fi
  pmset -g batt 2>/dev/null | grep -q "InternalBattery" && LAPTOP=true
  pmset -g batt 2>/dev/null | grep -q "Battery Power" && ON_BATT=true
  # "Reduce motion" in the accessibility settings. The key is missing until someone has used the switch.
  if [ "$(defaults read com.apple.universalaccess reduceMotion 2>/dev/null)" = "1" ]; then ANIM=false; else ANIM=true; fi
  system_profiler SPCameraDataType 2>/dev/null | grep -q "Model ID" && CAMS="camera"
  system_profiler SPAudioDataType 2>/dev/null | grep -qi "Input" && MICS="microphone"
else
  SYSTEM="Linux"
  OSNAME="$( (. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME") || uname -sr)"
  CPU="$(awk -F: '/^model name/ { sub(/^ */, "", $2); print $2; exit }' /proc/cpuinfo 2>/dev/null)"
  [ -n "$CPU" ] || CPU="$(lscpu 2>/dev/null | sed -n 's/^ *Model name: *//p' | head -n1)" # ARM boards
  [ -n "$CPU" ] || CPU="$(uname -m)"
  CORES="$(lscpu -p=CORE,SOCKET 2>/dev/null | grep -v '^#' | sort -u | wc -l | tr -d ' ')"
  [ "$CORES" = "0" ] && CORES=""
  THREADS="$(nproc 2>/dev/null)"
  RAM="$(awk '/^MemTotal/ {printf "%.1f", $2/1048576}' /proc/meminfo)"
  RAMFREE="$(awk '/^MemAvailable/ {printf "%.1f", $2/1048576}' /proc/meminfo)"

  # NVIDIA: exact total and free memory. With a broken driver nvidia-smi prints an error
  # sentence and fails; on boards with shared memory it prints [N/A] instead of a number.
  NV=""
  if command -v nvidia-smi >/dev/null 2>&1; then
    NV="$(nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader,nounits 2>/dev/null)" || NV=""
    GPUS="$(printf '%s\n' "$NV" | awk -F', ' 'NF >= 3 {
      gsub(/"/, "", $1)
      total = ($2 ~ /^[0-9]/) ? sprintf("%.1f", $2 / 1024) : "null"
      free = ($3 ~ /^[0-9]/) ? sprintf("%.1f", $3 / 1024) : "null"
      printf "%s{\"name\": \"%s\", \"vram_gb\": %s, \"vram_free_gb\": %s, \"integrated\": false}", (c++ ? ", " : ""), $1, total, free }')"
  fi
  # Every other card. AMD's driver publishes its memory in /sys; under 2 GB is the CPU's own graphics.
  if command -v lspci >/dev/null 2>&1; then
    OTHER="$(lspci -D 2>/dev/null | awk -v skip_nvidia="$GPUS" '
      function bytes(slot, what,   path, value) {
        path = "/sys/bus/pci/devices/" slot "/mem_info_vram_" what
        value = ""
        if ((getline value < path) <= 0) value = ""
        close(path)
        return value
      }
      tolower($0) ~ /^[^ ]+ (vga|3d|display)[^:]*: / {
        slot = $1
        name = $0
        sub(/^[^ ]+ [^:]*: /, "", name)
        gsub(/["\\]/, "", name)
        if (skip_nvidia != "" && name ~ /NVIDIA/) next
        if (name ~ /VMware|VirtualBox|QXL|Virtio|Cirrus|ASPEED|Matrox|Microsoft/) next
        total = bytes(slot, "total")
        used = bytes(slot, "used")
        integrated = "false"
        if (name ~ /Intel/ && name !~ /DG2|Battlemage|Arc (A[0-9]|B[57][0-9]|Pro [AB][0-9])/) integrated = "true"
        if (name ~ /AMD|ATI/ && (total != "" ? total < 2147483648 : name ~ /Radeon (Vega|Graphics)/)) integrated = "true"
        printf "%s{\"name\": \"%s\", \"vram_gb\": %s, \"vram_free_gb\": %s, \"integrated\": %s}", (c++ ? ", " : ""), name,
          (total != "" ? sprintf("%.1f", total / 1073741824) : "null"),
          (total != "" && used != "" ? sprintf("%.1f", (total - used) / 1073741824) : "null"), integrated
      }')"
    if [ -n "$GPUS" ] && [ -n "$OTHER" ]; then GPUS="$GPUS, $OTHER"; else GPUS="$GPUS$OTHER"; fi
  fi
  ls /sys/class/power_supply/ 2>/dev/null | grep -qi '^BAT' && LAPTOP=true
  grep -qi "Discharging" /sys/class/power_supply/BAT*/status 2>/dev/null && ON_BATT=true
  # GNOME and the desktops built on it. Elsewhere the value stays null (unknown).
  case "$(gsettings get org.gnome.desktop.interface enable-animations 2>/dev/null)" in true) ANIM=true ;; false) ANIM=false ;; esac
  ls /dev/video* >/dev/null 2>&1 && CAMS="camera"
  grep -q "capture" /proc/asound/pcm 2>/dev/null && MICS="microphone"
fi

DISK="$(df -kP / | awk 'NR==2 {printf "%.1f", $4/1048576}')"
DISK_PROJ="$(df -kP . | awk 'NR==2 {printf "%.1f", $4/1048576}')"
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
GIT="$(ver git --version)"
# While its server is off, Ollama prints a warning first and its version on the next line
OLLAMA=""
command -v ollama >/dev/null 2>&1 && OLLAMA="$(ollama --version 2>/dev/null | sed -n 's/.*version is //p' | head -n1)"

cat <<EOF
{
  "system": $(q "$SYSTEM"),
  "os": $(q "$OSNAME"),
  "cpu": $(q "$CPU"),
  "cores": $(n "$CORES"),
  "threads": $(n "$THREADS"),
  "ram_gb": $(n "$RAM"),
  "ram_free_gb": $(n "$RAMFREE"),
  "gpus": [$GPUS],
  "unified_memory": $UNIFIED,
  "disk_free_gb": $(n "$DISK"),
  "disk_free_gb_project": $(n "$DISK_PROJ"),
  "loaded_models": $LOADED,
  "pulled_models": $PULLED,
  "laptop": $LAPTOP,
  "on_battery": $ON_BATT,
  "animations": $(n "$ANIM"),
  "cameras": [$( [ -n "$CAMS" ] && q "$CAMS")],
  "microphones": [$( [ -n "$MICS" ] && q "$MICS")],
  "python": $(q "$PY"),
  "node": $(q "$NODE"),
  "ollama": $(q "$OLLAMA"),
  "git": $(q "$GIT")
}
EOF
