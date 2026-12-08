# Deploying Timor Plaza to an Ubuntu VPS (Docker + Nginx + Cloudflare)

```
visitor ──► Cloudflare (WAF, TLS, cache) ──► Nginx on the VPS ──► 127.0.0.1:3000  app   ─┐
                                              (rate limits, CSP)                          ├─► db (PostgreSQL, Docker network only)
                                                                   cron ──► app ──────────┘
                                                                   volumes: pgdata, uploads
```

| File | What it is |
| :--- | :--- |
| `Dockerfile` | Multi-stage image: `runner` (the app, non-root, read-only filesystem) and `migrator` (migrations, seed, admin creation) |
| `docker-compose.yml` | The production stack: `db`, `migrate` (one-shot), `app`, `cron` |
| `docker-compose.dev.yml` | Local development database only (`npm run db:up`) |
| `.env.production.example` | Every setting, annotated. Copy to `.env` on the server |
| `deploy/nginx/timorplaza.conf` | Reverse proxy: HTTPS, rate limits, upload limits, CSP, Cloudflare real-IP |
| `deploy/nginx/cloudflare-realip.conf` | Cloudflare address ranges (regenerate with `update-cloudflare-ips.sh`) |
| `deploy/scripts/` | `backup.sh`, `restore.sh`, `update-cloudflare-ips.sh`, `ufw-cloudflare.sh` |

## 1. Prepare the server (once)

```bash
sudo apt update && sudo apt install -y nginx ufw git
# Docker Engine + Compose plugin: https://docs.docker.com/engine/install/ubuntu/
sudo usermod -aG docker "$USER"            # log out and in again
sudo mkdir -p /opt/timor-plaza && sudo chown "$USER" /opt/timor-plaza
git clone https://github.com/voracode/timor-plaza.git /opt/timor-plaza && cd /opt/timor-plaza
```

## 2. Configure

```bash
cp .env.production.example .env && chmod 600 .env
# Fill in: NEXT_PUBLIC_SITE_URL, BETTER_AUTH_URL, POSTGRES_PASSWORD, BETTER_AUTH_SECRET, CRON_SECRET
# (+ SMTP_* for e-mail, S3_* if you do not want local uploads). Secrets:  openssl rand -base64 48
```

* `NEXT_PUBLIC_SITE_URL` is baked into the build. If you change the domain later, run `docker compose build` again.
* Use letters, digits and `- _ .` in `POSTGRES_PASSWORD` (it goes into a connection URL).

## 3. Build and start

```bash
docker compose build
docker compose up -d            # db → migrate (migrations + idempotent seed) → app → cron
docker compose ps               # app should become "healthy"
curl -s http://127.0.0.1:3000/api/health          # {"status":"ok"}
```

Create the first staff account (prints a generated password once; Super Admin by default):

```bash
docker compose run --rm migrate npx tsx scripts/create-admin.ts --email you@timorplaza.com --name "Your Name"
```

Sign in at `https://<your-domain>/admin/login`, then turn on two-factor authentication under *Account & security*.

## 4. Nginx and Cloudflare

1. In Cloudflare: add the hostname (proxied), SSL/TLS mode **Full (strict)**, *Always Use HTTPS* on. Create an **Origin CA certificate** (SSL/TLS → Origin Server) and save it as `/etc/ssl/cloudflare/<domain>.pem` / `.key` (`chmod 600` the key).
2. Edit the hostname in `deploy/nginx/timorplaza.conf`, then:
   ```bash
   sudo cp deploy/nginx/timorplaza.conf /etc/nginx/sites-available/timorplaza.conf
   sudo ln -sf /etc/nginx/sites-available/timorplaza.conf /etc/nginx/sites-enabled/timorplaza.conf
   sudo bash deploy/scripts/update-cloudflare-ips.sh      # real-IP trust list + reload
   sudo nginx -t && sudo systemctl reload nginx
   ```
3. Set `CLIENT_IP_HEADER="cf-connecting-ip"` in `.env` (already the example default) so rate limits and the audit log record the real visitor address. Nginx overwrites that header and only trusts Cloudflare's ranges, so it cannot be forged.
4. Firewall (SSH open, 80/443 from Cloudflare only): `sudo SSH_PORT=22 bash deploy/scripts/ufw-cloudflare.sh`.
5. Recommended in Cloudflare: WAF managed rules on, *Bot Fight Mode*, a rate-limiting rule for `/api/auth/*`, and **Authenticated Origin Pulls** (uncomment the block in the Nginx file) so only Cloudflare can reach the origin.

> Nginx 1.25.1+ prefers a separate `http2 on;` directive; the `listen … http2` form used here works on Ubuntu 22.04 and 24.04.

## 5. Backups

```bash
sudo bash deploy/scripts/backup.sh              # one-off
# nightly:  30 2 * * *  cd /opt/timor-plaza && bash deploy/scripts/backup.sh >>/var/log/timor-plaza-backup.log 2>&1
```

It writes `db-<time>.sql.gz` and `uploads-<time>.tar.gz` (14 days kept). Copy them off the server. Restore (destructive, asks for confirmation):

```bash
docker compose stop app cron
bash deploy/scripts/restore.sh /var/backups/timor-plaza/db-….sql.gz [uploads-….tar.gz]
docker compose up -d
```

## 6. Updating

```bash
cd /opt/timor-plaza && git pull
docker compose build
docker compose up -d            # the migrate service applies new migrations before the app restarts
docker image prune -f
```

Roll back by checking out the previous commit and repeating the three commands (migrations are forward-only: restore a backup if a migration has to be undone).

## 7. Operations cheat sheet

```bash
docker compose logs -f app                       # application log
docker compose logs cron | tail                  # the 15-minute expiry job ("ok …")
docker compose exec db psql -U timorplaza timorplaza
docker compose run --rm migrate npx prisma migrate status
docker compose restart app
```

Set `SEED_ON_DEPLOY="0"` once you no longer want the seed to run on each deploy (it only fills missing rows and never overwrites admin edits, so leaving it on is safe).

## Verification checklist

Run through this after the first deploy and after major changes.

**Stack**
- [ ] `docker compose ps`: `db`, `app` healthy; `migrate` exited 0; `cron` running
- [ ] `curl -s http://127.0.0.1:3000/api/health` → `{"status":"ok"}`; the app port is **not** reachable from another machine
- [ ] `docker compose exec db …` works; port 5432 is **not** published on the host (`ss -ltn | grep 5432` shows nothing)
- [ ] `.env` is `chmod 600`, not in git; no secrets in `docker compose logs`

**Public site**
- [ ] `https://<domain>/` redirects to `/en`; all 13 languages open (`/tet`, `/pt`, `/id`, `/ms`, `/fil`, `/km`, `/my`, `/th`, `/lo`, `/vi`, `/ko`, `/ja`)
- [ ] Stores, Corporate, Happenings, Cinema, Careers, About, Contact render; the search palette (Ctrl/Cmd+K) returns results
- [ ] `/sitemap.xml` lists `https://<domain>/…` URLs (not localhost); `/robots.txt` blocks `/admin` and `/api/`; page source canonical/hreflang use the real domain
- [ ] Contact form, newsletter and a test application (PDF) succeed; an uploaded logo/poster is served from `/api/files/public/…`
- [ ] A missing page returns a real 404; response headers include HSTS and the Content-Security-Policy; no CSP violations in the browser console (YouTube and the map load after you click them)

**Staff area**
- [ ] `/admin` redirects to the login page when signed out; sign-in works; 2-factor enrolment and login work
- [ ] Each role sees only its menu (Marketing, Directory & Leasing, HR, Concierge, Viewer/Auditor): create one test user per role and open every page
- [ ] A tenant edit appears on the public site within seconds (cache revalidation); an audit-log entry exists for it, with the real visitor IP
- [ ] A résumé uploaded through Careers cannot be fetched by URL, and downloads only through *Careers → Applicants → Download CV* (audited)

**Security & operations**
- [ ] `https://<domain>/api/cron/archive-expired` returns 404 from the internet; `docker compose logs cron` shows `ok`
- [ ] Repeated wrong passwords on `/admin/login` are rate-limited (429)
- [ ] With Cloudflare: direct hits to the server IP on 80/443 are refused (firewall / Authenticated Origin Pulls)
- [ ] `deploy/scripts/backup.sh` produced both files and `gzip -t` passes; a test restore on a scratch machine works
- [ ] Disk space, certificate expiry (Origin CA is valid for years) and the monthly `update-cloudflare-ips.sh` are on your calendar
