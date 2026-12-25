# Founder decisions 2026-12-24 — operations

On 2026-12-24 the founder delegated every open decision that analysis can settle. This file
records the ones on recovery, monitoring and on-call. What needs an account, money or a named
person is under **Still owner action**.

| ID | Question | Decision | Rationale (cite §) | Implemented in | Revisit when |
|---|---|---|---|---|---|
| OPS-1 | 27 Q6: WAL to R2, or managed Postgres? | **WAL to R2**, built from Postgres's own `archive_command` and `pg_basebackup` plus the existing age and R2 code. | 27 E-11. Managed Postgres costs about €18 a month of a €25 ceiling (GV-9). wal-g would add a binary to the database image and a second encryption path. The database container never holds an R2 credential: it writes to a spool and a host timer uploads. | `core/backup/wal-*.ts`, `adapters/backup/wal-tools.ts`, `app/wal-cli.ts`, `infra/backup/` | U-10, or operating it takes more than an hour a month |
| OPS-2 | How long is the WAL archive kept? OPERATIONS §6.2 rule 9 allowed 28 days. | **14 days**, with a weekly base backup taken right after a `VACUUM` of the personal tables. | A physical backup copies erased rows until a vacuum removes them. Worst case is 7 days to the next vacuum, 14 days of retention and 1 day of lifecycle delay: 22 days, inside the 30-day limit. With 28 it would be 36. Older restores use the nightly dumps. | `wal-archive.ts`, `retention.ts`, `erasure-horizon.ts` | Counsel answers the residue question below |
| OPS-3 | How is the 15-minute RPO met, and when is it on? | `archive_timeout` **5 min**, upload every **60 s**. **Off by default**; `FIRE_WATCH_WAL_ARCHIVE=on` must be set before the first stored watch zone. | OPERATIONS §5 rule 2 ties the target to the first zone. 5 min plus one upload leaves room for two failed uploads. Off by default because without an R2 token the spool would only fill the disk. | `infra/compose.yaml`, `infra/deploy.sh` | The first zone is stored |
| OPS-4 | C5-a: arm the WAL lag thresholds | **Armed: warn 15 min, page 60 min.** Added: base backup late at 8 days, page at 10. | thresholds-ops C5-a. The lag is measured from the point a restore would reach, so a failed archive command, a dead timer and a refused upload all show. A base missing for 14 days makes the archive useless, hence the page at 10. | `infra/metrics/rules/wal.yaml` | One month of lag data |
| OPS-5 | J1: how does the canary travel, and how often? | **Hourly**, silent, from a separate `operator_outbox` through the dispatch loop to the operator bot. Each provider acknowledgement pings the `alert-canary` check. Off until the bot is configured and dispatch is on. | GP-20. Every minute would be 1,440 messages a day in the chat that carries the pages. healthchecks.io judges the silence, so a dead VM pages too. Limit: it does not run the claim query of the user outbox; the queue-age page covers that. | Migration 064, `operator-gateway.ts`, `pg-operator-outbox.ts`, `healthchecks-canary-ping.ts` | A failure the canary missed |
| OPS-5b | Does the kill switch stop the canary? | **No.** | The switch stops messages to users. An operator who has just used it needs to know the path still works before resuming, and a second page about silence would only distract. | `operator-gateway.ts` | — |
| OPS-6 | Telegram answers 200 with a body that is oversized, unreadable or not JSON. Sent, or retry? | **Retry** (unchanged). | See below. | `telegram-channel.ts`; tests added | Provider logs show such replies |
| OPS-7 | May a permanent Telegram refusal close a canary? | **No.** It is retried at most every 5 min until it succeeds. | Only the operator can repair the bot or the chat. A closed canary would stop ageing and so stop paging. | `operator-gateway.ts` | — |
| OPS-8 | R5-SRE-13: paging hours | **07:00–23:00 every critical page with voice. At night, voice only for four faults that silence or corrupt alerts.** | 27 R-7: one person cannot answer everything for four and a half months. At night the map degrades honestly by itself; a dead alert path does not. | [Runbook 00](../../runbooks/00-season-on-call.md) §2 | After the first month of season pages |
| OPS-9 | When is voice on? OPERATIONS said June to September, L-12 says to 15 October. | **1 June to 15 October.** | One season window in every document. Half a month more costs about €1. | OPERATIONS §3.1, runbook 00 | The season window moves |
| OPS-10 | 27 Q5: what may the second person do? | **Read, and engage the kill switch. Not release it.** By an SSH key with a forced command. | 27 E-13. Stopping is safe to delegate (R4, "fail closed"); resuming needs the cause. A forced command keeps the limit without trusting anyone to remember it. | Runbook 00 §5 | A second person gets operator duties |
| OPS-11 | What is published about unavailable hours? | A **standing text** with the hours, what users will see, and 112. Plus a notice for any planned absence of 2 h or more in season. | 27 E-13. Users who know the limits can plan around them; an unstated gap is a false promise. | Text in runbook 00 §6; not yet in the app | The status page exists (J5) |
| OPS-12 | R5-SRE-9: where does the 24 h soak run? | **On the rehearsal host**, not again on the laptop. | The gate asks for 2 vCPU, 4 GB and every loop, which a laptop run cannot show. The laptop run also needs Docker Desktop and the machine up for a day, and it was cut off after 9 h 18 min. Cost: the RSS growth seen there stays unexplained until a host exists. | OPERATIONS §9.2, `scripts/worker-soak*.mjs` | The host is late, or worker memory becomes a concern sooner |

## OPS-6 in full

Telegram says a message was accepted with `ok: true` in the body. A 200 without it leaves two
possibilities.

- **Telegram accepted it and the body was damaged on the way.** A retry sends the alert again.
  The user sees the same fire twice, at worst six times over 6 hours, which are the shipped
  retry limits.
- **Something else answered**: a captive proxy, a filter, an error page served as 200. Nothing
  was sent. Treating it as sent loses the alert for good, and the record says it was delivered.

The first is a nuisance and visible. The second is a missed fire warning and invisible. A
timeout after the request was written has the same doubt today and is also retried. The 256 KiB
limit is ten times the largest real reply, so a genuine answer does not reach it.

## Known limits

- **Vacuum does not blank pages.** After a `VACUUM` the bytes of a deleted row can stay in free
  space inside a page until it is reused, and a base backup copies pages. Reading them takes
  forensic work on a decrypted file, and the file is gone after 14 days. Counsel should confirm
  that this counts as erased; the DPIA should name it.
- **Zones need WAL.** With a zone key set and `FIRE_WATCH_WAL_ARCHIVE` not `on`, the production
  API refuses to start (`assertZonesRecoverable`). An independent review found that compose did
  not tell the API it was in production, so this did not work until then; a test now reads the
  compose file. It checks the setting, not that uploads work.
  The lag alert covers that.
- **Not proven yet:** R2 itself, real `age` encryption in the restore test (a pass-through
  stands in), the systemd units on a host, and a real Telegram send.

## Still owner action

- **Open the accounts:** the operator bot and the `fw-alerts` chat, healthchecks.io with the
  `alert-canary` check (period 1 h, grace 30 min), Grafana Cloud, the voice service.
- **R2:** a bucket with the `fire-watch-wal-14d` lifecycle rule on `fw-wal/`, then
  `FIRE_WATCH_WAL_ARCHIVE=on` and `infra/metrics/rules/wal.yaml` loaded.
- **Name the second person** in runbook 00 §1 and rehearse the forced command with them.
- **Counsel:** the vacuum residue question above.
- **Publish** the standing text.
