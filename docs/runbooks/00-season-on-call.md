# 00 — Season on-call for one operator

> **PRE-SEASON DRAFT (2026-12-24).** No season has run on this. The operator bot, the voice
> service and the off-box checks are accounts the founder still has to open. Until they
> exist, nothing here pages anyone.

One person cannot be on call for four and a half months. This runbook says when the phone
must be answered, what happens when it is not, and what users are told about the difference.
The numbers it uses are owned by [OPERATIONS §3](../OPERATIONS.md#3-three-leg-meta-alerting).
Decisions: [operations record](../decisions/founder-2026-12-24/operations.md), OPS-8 to OPS-11.

## 1. Who

| Role | Person | May do |
|---|---|---|
| Operator | the founder | everything |
| Second person | **`<NAME, PHONE: the founder fills this in before 1 June>`** | read the dashboards and the status page; engage the kill switch. Nothing else: no deploy, no database, no secrets, and no *release* of the kill switch |

The second person is not a second on-call. They are who can stop wrong alerts when the
operator cannot be reached. While the placeholder stands, there is no second person, and §6
applies to every hour the operator is away.

## 2. Paging hours

The season is 1 June to 15 October, the same window as the deploy regime (GATES L-12). All
times are Europe/Sofia.

| When | What rings | Expected response |
|---|---|---|
| Season, 07:00–23:00 | every critical page; voice call after 10 min without an acknowledgement | acknowledge within 30 min |
| Season, 23:00–07:00 | every critical page in Telegram; voice call only for the night list below | best effort for the night list; everything else waits for 07:00 |
| Out of season | critical pages in Telegram, no voice | best effort, same day |

**Night list.** These are the faults where people stop getting warnings, or get wrong ones,
and nothing degrades by itself:

- `alert-canary` or `meta-alerts` silent or failing: the alert path or its monitor is dead;
- `AlertSendsDropped`, or a paging dispatch halt: alerts are being lost or withheld;
- `ingest-cycle` silent: no new fire can be detected;
- the external probe on the R2 snapshot URL: the fallback map is gone too.

A warning never rings. Read warnings once a day.

## 3. Escalation

1. **Telegram, first.** The operator bot posts to the private `fw-alerts` chat. It is not the
   bot users talk to. Give the chat a loud sound and a Do-Not-Disturb exception on the phone.
2. **Voice, after 10 min** without an acknowledgement, 1 June to 15 October.
3. **E-mail** to the operator mailbox is a copy for the record. It never wakes anyone.
4. **The second person** is called by the operator before a planned absence, or calls the
   operator when they see wrong alerts. No system pages them.

Acknowledge on purpose. "Seen, it can wait until morning" is a valid answer when it is
recorded with its reason.

The hourly "Fire Watch delivery check" in `fw-alerts` is the canary. It is silent and needs no
action. If it stops, the `alert-canary` check pages within 90 minutes.

## 4. When a page arrives

| Page | Go to |
|---|---|
| `ingest-cycle`, freshness 500 | [01](01-pipeline-stale.md) |
| everything silent at once, `/readyz` failing, WAL or backup pages | [02](02-vm-loss-and-restore.md) |
| `alert-canary`, `meta-alerts`, `AlertSendsDropped`, dispatch halt, wrong alert | [03](03-alert-dispatch-misfire.md) |
| overlay, quota, licence | [04](04-upstream-overlay-quota-licence.md) |
| traffic | [05](05-traffic-surge.md) |

If alerts are going out wrong and the cause is not clear within five minutes, engage the kill
switch first and investigate after.

**During a severe event** the operator has two actions: engage the kill switch, or roll back
to `last_good`. New code waits for a second person's acknowledgement (GATES L-12, box 2).

## 5. The second person's one action

Set up once, before the season. The second person makes an SSH key. The operator adds it to
the `deploy` user's `authorized_keys` with a forced command, so that the key can do this and
nothing else, whatever is typed:

```text
restrict,command="cd /srv/fire-watch && docker compose exec -T worker sh -c 'touch \"$FIRE_WATCH_STATE_DIR/alert-dispatch/kill-switch\"' && echo STOPPED" ssh-ed25519 AAAA... second-person
```

They then run `ssh deploy@<host>` and must see `STOPPED`. The operator confirms the
`kill_switch` halt in the next `alert_dispatch` line and is the only one who removes the file
([03](03-alert-dispatch-misfire.md) M2). For reading, give them viewer access to Grafana and
the status page.

`NOT YET BUILT (B9)`: there is no host, so the forced command has not been tried. Rehearse it
in the pre-season drill with dispatch running.

## 6. When nobody is available

Nights, flights and illness will happen. The system must be safe without an answer:

- the map keeps serving the last snapshot from R2, with its real age;
- alerts queue in the database and expire after 6 hours instead of arriving late as news;
- the breaker and the global send limit stop a runaway without a person.

Two hours or more out of reach in season is a **planned absence**: tell the second person, do
not deploy in the 24 hours before it, and put the notice below on the status page.

Published standing text, in the app's About page and on the status page:

> Fire Watch is run by one person. Outside 07:00–23:00 (Bulgarian time) a fault may not be
> fixed until morning. The map then shows the time of its last data, and alerts may be late or
> missing. Fire Watch does not replace official warnings. In an emergency call 112.

Notice for a planned absence:

> From <time> to <time> faults may take longer to fix. If the map shows old data or you do not
> receive an alert, rely on official channels. In an emergency call 112.

`NOT YET BUILT (J5)`: the status page. The About page does not carry the text yet.

## 7. Before 1 June

- [ ] The second person is named in §1, has agreed, and has engaged the kill switch once.
- [ ] A test page reached the phone through Telegram with Do Not Disturb on.
- [ ] An unacknowledged test page produced a call after 10 minutes.
- [ ] `alert-canary` exists (period 1 h, grace 30 min) and paged when the worker was stopped.
- [ ] The standing text is published.
- [ ] The drills in [02](02-vm-loss-and-restore.md) ran this quarter, with a point-in-time
      restore.
