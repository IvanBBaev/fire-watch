# 02 — VM loss and database restore

> **PRE-SEASON DRAFT (2026-09-23).** Not yet exercised on a live incident or on a real
> host. There is no production host yet. The C6 backup and restore CLIs exist but have
> never run against a real host, and J2's timed drill has never run. Revise after season 1
> and at every pre-season drill (see [README](README.md)).

**Class.** The single VM, its disk or its Postgres database is lost, corrupted or
suspected compromised. The read path survives by construction: T2 serves the last
snapshot from R2 with an honest age label. The write path and the interactive path
are down until recovery.

**Sources.**
- Review 04 RB-2 (VM loss, RTO 2–4 h) and RB-3 (DB restore), merged here because they
  are one recovery path.
- OPERATIONS §5: the RTO row names "RB-2 written and current"; rule 4 puts secrets on
  the RTO path.
- OPERATIONS §6.3 (restore drill) and §9 (host contract).
- RISKS R2 and the watchlist rows "No delivery path to a host" and "Single-operator
  archive survival".
- IMPLEMENTATION-PLAN WP8.

**Targets (OPERATIONS §5; not restated as new numbers here).** RTO 2–4 h for total VM
loss. RPO 24 h at MVP (nightly dump). RPO ≤ 15 min from the first stored watch zone
(WAL archiving).

## 1. Detection signal

| Signal | Where | Meaning |
|---|---|---|
| All worker checks go silent at once (`ingest-cycle`, `snapshot-push`, `effis-refresh`, `meta-alerts`) | healthchecks.io via `FIRE_WATCH_HEARTBEAT_URL` | The VM, or the whole stack, is gone. A single silent check is [01](01-pipeline-stale.md). |
| `/healthz` unreachable from outside | UptimeRobot (OPERATIONS §3 leg 3) | The origin is down. |
| `/readyz` non-200, `/healthz` 200 | health API | The process is up but the database is not (readiness is DB-only, review 02 §5.10). |
| `{"ingest_cycle": {...}, "degraded": true}` with `write_failed` / `status_write_failed` on every source | worker stdout | Database writes are failing. |
| `fire-watch.service` in `failed`; `fw-notify-failure` fired | systemd (`infra/host/fire-watch.service`, `StartLimitBurst=3` in 30 min) | The stack cannot come up. |
| `nightly-backup` row `warn`/`critical` (26 h / 50 h, does not 500) | `/api/health/freshness` | The last good backup is getting old. This does not page, but it widens the RPO window of any restore. |

Gaps:
- `NOT YET BUILT (C5)`: none of the healthchecks.io checks or the UptimeRobot monitors
  exist yet.
- `NOT YET BUILT (B9)`: there is no provisioned host to lose. `infra/provision.sh`
  fits the 32 KiB user_data cap (gzip+base64; see `infra/README.md`, "user_data
  size") but has not yet run against a real Hetzner account.

## 2. Triage

1. **Is it the provider or us?** Check the Hetzner status page and the Hetzner console
   for the server (`fire-watch-prod-1` by default in `infra/provision.sh`). A host that
   is powered off or unreachable from the console means VM loss; go to M2.
2. **If SSH works** (as `deploy`, the only login):
   ```sh
   sudo systemctl status fire-watch.service
   cd /srv/fire-watch && docker compose logs --since 30m
   df -h
   curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:${FIRE_WATCH_API_PORT:-8080}/readyz
   ```
   A full disk, a crash-looping Postgres container or corrupted data files mean
   database loss; go to M3. A stack that simply stopped goes to M1.
3. **Is compromise suspected?** (unknown logins, unexpected processes, modified files)
   Then do not reuse the VM or its data directory. Go to M2 with a fresh VM, and rotate
   secrets per M4.
4. **Record the last good backup's timestamp** before you touch anything. It fixes the
   actual RPO of this incident.

## 3. Mitigation

- **M1 — The stack stopped; the host is fine.**
  ```sh
  sudo systemctl restart fire-watch.service
  ```
  If it returns to `failed`, read the logs for exit code `2` (misconfiguration names
  every missing variable) or a Postgres start error, then go to M3.
- **M2 — The VM is lost: build a new one** (review 04 RB-2 order).
  1. Create the VM from the host contract:
     `HCLOUD_TOKEN=<token> infra/provision.sh --deploy-key <path.pub>`.
     - `NOT YET BUILT (B9)`: never yet run against a real VM. Preflight passes the
       size check (15,124 of 32,768 bytes as of 2026-12-21) and still refuses
       (exit 2) if the contract outgrows the cap. The image needs cloud-init 20.3
       or later.
     - The token is taken from the environment only, never as a flag.
  2. Deploy the pinned images through `.github/workflows/deploy.yml`.
     - The `host` job ships `app.env`/`secrets.env` and runs `fw-deploy <sha>
       --secrets`; the image carries `compose.yaml` and `deploy.sh` (R5-SRE-5,
       rehearsed on a local VM, never run against a real host).
     - The deploy's `migrate` one-shot applies migrations to the empty database behind
       the advisory lock (OPERATIONS §9.3 rule 3); the worker starts only after it.
     - The first deploy has no `last_good`, so a failed first deploy leaves the stack
       as it is and exits 1 instead of rolling back.
  3. Restore the secrets env from the password manager. The canonical store is GitHub
     Environments, rendered to `/etc/fire-watch/secrets.env` (OPERATIONS §8.2).
     Confirm the tier-0 offline copies (VAPID private key, zone-encryption key) are
     reachable. Rule 4 of §5: a restore without them is a failed recovery.
  4. Restore data: M3.
  5. Flip the origin IP in Cloudflare (proxied, so the change is instant). The origin
     hostname is never published (§10 rule 4).
- **M3 — Restore the database.**
  - The restore is `server/dist/app/restore-cli.js` (C6). It always restores into a
    **new scratch database** and never over an existing one. Its name must contain
    `restore`, `scratch` or `drill` as a word, and it cannot be `fire_watch`. Run it
    from the compose directory, on the rebuilt host or on the operator's machine with
    Docker access to the target Postgres. The paths below are the host's; in a checkout the
    CLIs are under `server/dist/app/`. The environment it needs:
    - The **read** credential, as `FIRE_WATCH_RESTORE_R2_{ENDPOINT,BUCKET,ACCESS_KEY_ID,SECRET_ACCESS_KEY}`.
      Never use the VM's write-only backup token (OPERATIONS §6.2 rule 2). The read
      credential stays with the operator and is exported only for this shell.
    - `FIRE_WATCH_RESTORE_AGE_IDENTITY`: the absolute path of the age identity file
      (the tier-0 offline copy).
    - Optional: `PGUSER` (default `postgres`), `FIRE_WATCH_RESTORE_MAINTENANCE_DB`
      (default `postgres`), `FIRE_WATCH_RESTORE_WORKDIR` (default
      `/var/backups/fire-watch/restore`), and `FIRE_WATCH_BACKUP_PG_EXEC` (default
      `docker compose exec -T postgres`; `none` uses the host's client tools).

    ```sh
    cd /srv/fire-watch
    node /opt/fire-watch/backup/server/dist/app/restore-cli.js --database=fw_restore_0924
    # a specific night instead of the newest:
    node /opt/fire-watch/backup/server/dist/app/restore-cli.js --database=fw_restore_0924 \
      --key=fw-main/daily/2026/09/24/fire-watch-main-20260924T022000Z.dump.age
    ```

    - It restores the newest main artifact, or `--key`, then its personal companion
      from the same night. It checks each download against its recorded sha256 before
      anything is created.
    - A personal artifact at or past its 28-day retention is **never** restored. That
      is the erasure guarantee: an account erased more than 30 days ago cannot come
      back. `--main-only` skips the companion deliberately.
    - The last stdout line is `restore_summary`. Exit `0` means restored and verified.
      Exit `1` means it failed or it has `findings`; read them and do not promote.
      Exit `2` means misconfiguration.
  - Promote the verified scratch database. This is manual and has **not been
    exercised**. Stop only what uses the database, rename, then restart the stack, which
    applies any newer migrations. Do not stop `fire-watch.service` first: that removes the
    Postgres container the rename needs.

    ```sh
    docker compose stop api worker
    docker compose exec -T postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
      -c 'ALTER DATABASE fire_watch RENAME TO fire_watch_replaced' \
      -c 'ALTER DATABASE fw_restore_0924 RENAME TO fire_watch'
    systemctl restart fire-watch.service
    ```

  - **From the operator's machine, prefer the wrapper.** It runs the same CLI there and sends
    only `psql` and `pg_restore` to the box over SSH, so the read credential and the age
    identity never reach the VM. Export the `FIRE_WATCH_RESTORE_*` values above, build
    `server/`, then, once the stack runs:

    ```sh
    HCLOUD_TOKEN=<token> infra/provision.sh --restore-from newest --restore-database fw_restore_0924
    ```

    `--restore-from fw-main/…` picks a night, `--main-only` leaves out the companion, and
    `--ip <addr>` works without the Hetzner token. Exit codes are the CLI's. It never promotes.
    Tested against stand-ins only; it has not run on a real host.
  - After any restore, compare row counts against the gauges recorded at dump time
    (OPERATIONS §6.3). Record the migration version.
  - Detections lost inside the RPO window can be fetched again from FIRMS for
    `FIRMS_DAY_RANGE` days. Personal data (accounts, watch zones) cannot be, which is
    why RPO tightens to ≤ 15 min once zones exist (§5 rule 2).
- **M3b — Restore to a point in time** (only if WAL archiving was on; OPERATIONS §5 rule 5).
  Use it when the nightly dump loses too much, or to go back to just before a bad write. An
  integration test runs this path against a real Postgres. It has never run on a host or from
  R2.
  1. Stop the writers, send the last WAL, and lay out a new data directory. The environment
     is the same `FIRE_WATCH_RESTORE_*` as in M3. The target needs `Z` or an offset; leave it out to
     restore everything that was archived.

     ```sh
     cd /srv/fire-watch
     docker compose stop api worker
     # Close the open segment, if Postgres still runs, and upload what is spooled. The upload
     # also works while Postgres is down.
     docker compose exec -T postgres psql -U postgres -c 'SELECT pg_switch_wal()'
     sleep 5 && sudo systemctl start fire-watch-wal-ship.service
     ls /var/lib/fire-watch/wal-spool        # must be empty
     node /opt/fire-watch/backup/server/dist/app/wal-cli.js restore --data-dir=/var/lib/fire-watch/pg-restored \
       --target-time=2027-07-14T09:40:00Z
     ```

     Read the `wal_restore` line. `gap_after` must be `null`. Otherwise a WAL file is missing
     and the restore stops there. After a VM rebuild the bucket holds two databases; choose
     one with `--system-id=`.
  2. Start a **separate** server on it, with archiving off so that it cannot write into the
     archive it came from. Use the same image as `infra/compose.yaml`.

     ```sh
     chown -R 999:999 /var/lib/fire-watch/pg-restored && chmod 700 /var/lib/fire-watch/pg-restored
     docker run -d --name fw-pitr -v /var/lib/fire-watch/pg-restored:/var/lib/postgresql/data \
       <the postgres image of infra/compose.yaml> postgres -c archive_mode=off
     docker logs -f fw-pitr        # until "archive recovery complete"
     docker exec fw-pitr psql -U postgres -d fire_watch -c 'SELECT pg_is_in_recovery()'   # f
     ```

     A "recovery ended before configured recovery target was reached" error means the target is
     later than the archive. Choose an earlier one and start again from step 1 with an empty
     directory.
  3. Check the data. Then dump it from `fw-pitr`, load it into the production server as a
     scratch database, and promote that as in M3. If the production Postgres does not start,
     its data directory is lost: rebuild it as in M2 first. The production data directory is never
     replaced by hand.
  4. **Re-apply erasures.** Accounts erased after the target time are back. The restored
     `erasure_requests` ledger also ends at the target, so take the later rows from the old
     database or a newer nightly dump, and erase those accounts again before you promote.
  5. Take a new base backup
     (`systemctl start fire-watch-wal-base.service`). Remove `fw-pitr` and the directory: they
     hold personal data.
- **M4 — Compromise suspected** (review 04 RB-3). Rotate the DB password and every
  tier-1 secret in OPERATIONS §8.1, then rebuild as in M2.
  - The steps for each secret are in [07](07-credential-rotation.md).
  - If personal data may have been accessed, start the
    [breach runbook](../legal/breach-runbook.md): the 72 hours to notify КЗЛД run from
    awareness.

## 4. Communication

- **Operator.** Pages come through fw-alerts (OPERATIONS §3.1). `NOT YET BUILT (C5)`:
  the legs that would raise them.
- **Public.** Users keep a read-only, honestly labelled map from T2 (OPERATIONS §5
  rule 1). Say what is and is not working: the map shows data up to HH:MM; alerts and
  sign-in are paused.
  - `NOT YET BUILT (J5)`: a status-page incident, which must be hosted off the VM.
  - `NOT YET BUILT (founder decision, OPERATIONS §10 rule 2)`: the second announcement
    channel.
- **Alerts.** Alerts queued in the outbox before the loss are lost or kept according
  to the restore point. Never re-send them blindly after a restore. Follow
  [03](03-alert-dispatch-misfire.md) M1 (kill switch) before re-enabling dispatch, and
  review what is pending.

## 5. Recovery verification

1. `/readyz` returns 200. `/api/health/freshness` returns 200, with no paging row
   `critical` after one full budget window.
2. `fire-watch.service` is `active`. No `stopping`/`stopped` lines appear after the
   final start.
3. Row counts match the dump-time gauges, and the migration version is expected.
   The restore CLI runs these checks and reports them in `restore_summary`:
   - `migrations`: every migration in the checkout is applied in the restored database.
   - `personalRows`: on a `--main-only` restore, every personal table is empty (rule 8).
   - `retention`: no personal artifact past the erasure horizon is in the bucket.
   `NOT YET BUILT (C6)`: comparing counts against gauges recorded at dump time. The
   backup does not record per-table gauges yet, so compare `detections` against the
   last known `/api/health` figures by hand.
4. All three monitoring legs are green (review 04 RB-2 last step). `NOT YET BUILT
   (C5)` until provisioned.
5. The T2 object (`FIRE_WATCH_STATIC_SNAPSHOT_URL`) is fresh again: `r2_mirror_age`
   reports `level: "ok"`.
6. Secrets check: VAPID and zone-key presence confirmed, because push and zone
   decryption need them. Zone keys come from `FIRE_WATCH_ZONE_KEY` /
   `FIRE_WATCH_ZONE_KEY_ID`.
7. Dispatch is re-enabled only deliberately ([03](03-alert-dispatch-misfire.md) §5).

## 6. Post-incident note

Record in `WORKLOG.md`:
- the wall-clock minutes to a serving stack; this is the real RTO (OPERATIONS §6.3
  rule 4) and replaces the drill's number
- the artifact id and its timestamp
- the actual data loss window
- whether secrets were restored
- every defect found in this runbook

Any incident that used more than 50% of the API budget (3 h 39 min/month) needs a
published postmortem within 72 h (§4.1 rule 2). Feed the measured RTO back into J2's
drill record and the RISKS watchlist.
