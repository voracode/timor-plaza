#!/usr/bin/env bash
# Refresh Nginx's list of Cloudflare ranges (real-IP trust) and reload Nginx.
#   sudo bash deploy/scripts/update-cloudflare-ips.sh
# Run it from cron monthly if you like:  0 4 1 * *  root  bash /opt/timor-plaza/deploy/scripts/update-cloudflare-ips.sh
set -euo pipefail

OUT=/etc/nginx/conf.d/cloudflare-realip.conf
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

v4="$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4)"
v6="$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6)"
[ -n "$v4" ] && [ -n "$v6" ] || { echo "Could not download Cloudflare's IP lists" >&2; exit 1; }

{
  echo "# Generated $(date -u +%FT%TZ) by update-cloudflare-ips.sh — do not edit by hand."
  echo "# IPv4"
  while read -r net; do [ -n "$net" ] && echo "set_real_ip_from $net;"; done <<<"$v4"
  echo "# IPv6"
  while read -r net; do [ -n "$net" ] && echo "set_real_ip_from $net;"; done <<<"$v6"
  echo "real_ip_header CF-Connecting-IP;"
  echo "real_ip_recursive on;"
} >"$TMP"

install -m 644 "$TMP" "$OUT"
nginx -t
systemctl reload nginx
echo "Updated $OUT"
