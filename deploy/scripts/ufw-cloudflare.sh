#!/usr/bin/env bash
# Firewall for the VPS: SSH stays open, web ports 80/443 accept Cloudflare only, everything else is denied.
# The database and the app are never reachable from outside anyway (loopback / Docker network only).
#
#   sudo SSH_PORT=22 bash deploy/scripts/ufw-cloudflare.sh
#
# WARNING: make sure SSH_PORT is right before enabling, or you will lock yourself out.
set -euo pipefail

SSH_PORT="${SSH_PORT:-22}"
command -v ufw >/dev/null || { echo "ufw is not installed (sudo apt install ufw)" >&2; exit 1; }

v4="$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4)"
v6="$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6)"
[ -n "$v4" ] && [ -n "$v6" ] || { echo "Could not download Cloudflare's IP lists" >&2; exit 1; }

ufw --force reset >/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp" comment "ssh"

for net in $v4 $v6; do
  ufw allow from "$net" to any port 80,443 proto tcp comment "cloudflare"
done

ufw --force enable
ufw status numbered | head -n 20
echo "…done. (Docker publishes the app on 127.0.0.1 only, so it is not exposed by this firewall's rules either.)"
