#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="podman-compose.yml"
APP_PORT="8000"

get_lan_ip() {
  if command -v route >/dev/null 2>&1 && command -v ipconfig >/dev/null 2>&1; then
    local iface
    iface="$(route -n get default 2>/dev/null | awk '/interface:/{print $2}' | head -n 1)"
    if [ -n "${iface:-}" ]; then
      ipconfig getifaddr "$iface" 2>/dev/null || true
      return
    fi
  fi

  if command -v ip >/dev/null 2>&1; then
    ip -4 route get 1.1.1.1 2>/dev/null \
      | awk '{for (i = 1; i <= NF; i += 1) if ($i == "src") { print $(i + 1); exit }}'
    return
  fi

  if command -v hostname >/dev/null 2>&1; then
    hostname -I 2>/dev/null | awk '{print $1}'
  fi
}

podman compose -f "$COMPOSE_FILE" up --build -d "$@"

LAN_IP="$(get_lan_ip | tr -d '[:space:]')"

echo
echo "App started with Podman:"
echo "Local URL:   http://localhost:${APP_PORT}"
if [ -n "$LAN_IP" ]; then
  echo "Network URL: http://${LAN_IP}:${APP_PORT}"
else
  echo "Network URL: unavailable (LAN IP not found)"
fi
echo
echo "Logs: podman compose -f ${COMPOSE_FILE} logs -f bug-of-thrones"
