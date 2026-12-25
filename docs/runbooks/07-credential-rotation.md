# Runbook 07 — Credential rotation

> **Status: PRE-SEASON DRAFT (2026-12-25).** Written from the code and the deploy scripts.
> No rotation has been run: there is no production host yet (TASKS B9). It answers
> OPERATIONS §8.2 rule 6. What each secret can do in the wrong hands is in OPERATIONS §8.1.

## 1. When

- The triggers are in OPERATIONS §8.2 rule 7: exposure, a lost device, someone leaving, a
  provider's breach notice, and the yearly pre-season review.
- **Exposed secret:** revoke at the provider first, even if that stops the service. A stopped
  feed is visible and recovers; a key in someone else's hands does not.
- **Planned rotation:** create the new one, deploy it, check it, then revoke the old one.
- If personal data may have been read, start the
  [breach runbook](../legal/breach-runbook.md) at once. Its 72 hours run from awareness.

## 2. The standard path

Most secrets follow this. §3 names the exceptions.

1. Create the new credential at the provider, with the same scope as the old one.
2. GitHub → Settings → Environments → `production`: replace the value. `app.env` and
   `secrets.env` are stored whole (`FIRE_WATCH_APP_ENV`, `FIRE_WATCH_SECRETS_ENV`), so paste
   the complete file with one line changed. GitHub never shows the old text; start from the
   password-manager copy.
3. Run the `Deploy` workflow from `main`. It installs the files and recreates `worker`, `api`,
   `proxy` and `alloy`. The host jobs read `secrets.env` at their next start.
4. Do the check from §3, then revoke the old credential.
5. Update the password manager and note the date and the reason. Never write the value down
   anywhere else.

A failed deploy rolls back the code, **not the secrets**: the new files stay on the host. If the
new value is the cause, put the old one back in GitHub and deploy again.

If the pipeline is down, edit the file as root through the provider console and run
`sudo systemctl restart fire-watch.service`, which starts every container afresh. Copy the change into
GitHub the same day, or the next deploy reverts it.

## 3. Per secret

"Standard" means §2.

| Secret | Setting | Procedure | Check |
|---|---|---|---|
| FIRMS key | `FIRMS_MAP_KEY` in `app.env` | Request a new key from NASA FIRMS, then standard. Ask FIRMS to disable an exposed key | A new `ingest_cycle` line with `degraded: false` |
| EUMETSAT | `EUMETSAT_CONSUMER_KEY`, `_SECRET` in `app.env` | Regenerate in the EUMETSAT API portal, then standard. Tokens already issued live about an hour | A `lightning_refresh` line follows, not `lightning_refresh_failed` |
| User Telegram bot | `FIRE_WATCH_TELEGRAM_BOT_TOKEN` in `app.env` | BotFather `/revoke` ends the old token at once, so sends fail until the deploy. Engage the kill switch first ([03](03-alert-dispatch-misfire.md)) | Release the switch; the next send is accepted |
| Operator Telegram bot | `FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN` in `app.env` | As above, without the kill switch. Set the same token wherever the alerting tools use this bot | The hourly canary arrives |
| SES | `FIRE_WATCH_SES_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY` in `app.env` | IAM: add a second key to the same user, standard, deactivate the old key, delete it a day later | A sign-in mail arrives |
| R2, snapshot | `FIRE_WATCH_R2_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY` in `app.env` | New read-write token for the snapshot bucket only, then standard | An `r2_mirror_push` line follows, not `r2_mirror_push_failed` |
| R2, restore | password manager only; exported as `FIRE_WATCH_RESTORE_R2_*` during a restore | New **read-only** token for the backup bucket, then replace the password-manager entry. Nothing on the VM changes | `infra/provision.sh --restore-from newest` ends with `RESTORED AND VERIFIED`; drop the scratch database |
| R2, backups | `FIRE_WATCH_BACKUP_R2_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY` in `secrets.env` | New **write-only** token for the backup bucket, then standard | `sudo systemctl start fire-watch-backup.service` succeeds; with archiving on, the WAL lag falls |
| Backup encryption | `BACKUP_AGE_RECIPIENT` in `secrets.env` | §4.3 | A restore drill opens a new backup |
| Database password | `DATABASE_URL` in `app.env`, `POSTGRES_PASSWORD` | §4.1 | `/readyz` answers 200 |
| Zone key | `FIRE_WATCH_ZONE_KEY_ID`, `_KEY`, `_KEYS_RETIRED` in `app.env` | §4.2 | The rotation command exits 0 |
| Webhook key | `FIRE_WATCH_WEBHOOK_KEY_ID`, `_KEY`, `_KEYS_RETIRED` in `app.env` | New id and key active, old pair in `_RETIRED`, then standard. There is no re-seal command, so the old pair stays until no webhook uses it. After a leak, ask owners to recreate their webhooks | An existing webhook still delivers |
| Staff TOTP key | `FIRE_WATCH_STAFF_TOTP_KEY_ID`, `_KEY`, `_KEYS_RETIRED` | Not used on any host yet. Same shape as the webhook key; after a leak, members enrol TOTP again | A member signs in |
| VAPID | `FIRE_WATCH_VAPID_*` in `app.env` | **Do not rotate as routine.** It silences every push subscription, and the re-subscribe flow does not exist (OPERATIONS §8.2 rule 8). After a leak: kill switch, new pair, tell push users to subscribe again | — |
| ArcGIS key | `FIRE_WATCH_ARCGIS_API_KEY` in `app.env` | New key with the same referrer limits, then standard. Browsers hold it, so treat it as public and rely on its limits | The imagery layer loads |
| Heartbeat URLs | `FIRE_WATCH_HEARTBEAT_URL` in both files, `HEALTHCHECKS_DEPLOY_URL` in `secrets.env` | New ping key in healthchecks.io, then standard | Every check turns green within its period |
| Metrics token | `FIRE_WATCH_METRICS_TOKEN` | `openssl rand -hex 32`, then standard. The apps and Alloy change in the same deploy | Series keep arriving in Grafana |
| Grafana push token | `GRAFANA_CLOUD_TOKEN` | New access-policy token, then standard | Same |
| Origin certificate | `ORIGIN_TLS_CERT`, `ORIGIN_TLS_KEY` | New origin certificate in Cloudflare; replace **both**, then standard | The site loads through Cloudflare; revoke the old one |
| Cloudflare API | `CLOUDFLARE_API_TOKEN` | Roll the token in Cloudflare and replace it in GitHub | The next deploy's `web` job passes |
| Deploy SSH key | `DEPLOY_SSH_KEY` | §4.4 | A deploy passes and the old key is refused |
| Registry read token | `GHCR_READ_TOKEN` | New GitHub token with `read:packages` only; replace it in GitHub | The next deploy pulls its image |

There is no session-signing secret: a session is a random value looked up in the database. To
sign everyone out, revoke the sessions.

## 4. The ones with their own order

### 4.1 Database password

The password file is read only when the database is first created. Changing it in GitHub alone
breaks the next start of `api` and `worker`.

1. Choose a password of letters and digits only, because it also goes inside a URL.
2. In GitHub, change `POSTGRES_PASSWORD` and the password in `DATABASE_URL`.
3. On the host, as root, set it in the database. `\password` keeps it out of the shell
   history and sends it hashed:
   ```sh
   cd /srv/fire-watch && docker compose exec postgres psql -U postgres -d fire_watch
   \password postgres
   ```
   Use the role that `DATABASE_URL` names. Open connections keep working.
4. Deploy at once. A reconnect fails between steps 3 and 4.

### 4.2 Zone key

Old zones stay readable throughout.

1. Generate the key: `openssl rand -base64 32`. Pick an id that was never used.
2. In `app.env`, make the new pair active and add the old one to
   `FIRE_WATCH_ZONE_KEYS_RETIRED` as `id:base64`. Store the new key offline as well
   (OPERATIONS §8.2 rule 5). Deploy.
3. Re-seal, on the host as root:
   ```sh
   cd /srv/fire-watch && docker compose exec -T api node dist/app/zone-key-rotation-cli.js
   ```
   Repeat until it exits 0. Exit 3 means there is more to do. Exit 1 means some rows did not
   open or the run failed: keep the old key and read `failedByKeyId`.
4. Remove the old key from `_RETIRED` and deploy. **Keep its offline copy** until the last
   backup made before step 3 has expired, or a restore brings back zones nobody can open.

### 4.3 Backup encryption key

1. `age-keygen` on a computer that is not the server. Store the identity offline.
2. Replace `BACKUP_AGE_RECIPIENT` and deploy.
3. Run a backup. With archiving on, also run
   `sudo systemctl start fire-watch-wal-base.service`.
4. Keep the old identity until every file encrypted to it has expired. New backups do not
   protect old ones: after a leak, delete the old files once the new backup is verified.

### 4.4 Deploy SSH key

`deploy`'s key is part of `infra/cloud-init.yaml`, which runs only on a new server.

1. Generate a pair used for nothing else. Add the public half to `deploy`'s
   `authorized_keys` as root, next to the old one.
2. Replace `DEPLOY_SSH_KEY` in GitHub and deploy.
3. Remove the old line. Pass the new key to `provision.sh` from then on, or a rebuilt server
   will trust the old one.

## 5. Afterwards

- Search the logs for the old value (OPERATIONS §8.3 rule 5).
- Correct the row here if a step did not match.
