# Positioning

*Adopted 2026-12-24 under the founder's delegation
([GV-12](decisions/founder-2026-12-24/governance.md)). Nothing here has been sent or published. The
competitor facts come from [COMPETITORS.md](COMPETITORS.md) and are that project's own public
claims, last read on 2026-11-07.*

## 1. In one sentence

Fire Watch tells people in Bulgaria and the Balkans when satellites see a fire near a place they
care about, and says plainly how old and how certain that information is.

## 2. What it is not

- **Not an official warning.** It does not replace 112, BG-ALERT or the fire service.
- **Not the fastest map.** ISKRA reports VIIRS detections in about 6 minutes from its own reception
  partners. Our FIRMS data arrives 1 to 3 hours after the satellite passes.
- **Not the map with the most layers**, and not a tool for fire crews.
- **Not proven in a live season.** Nothing is deployed, and no user has received an alert.

## 3. Three differences you can check

Each is built and tested in this repository. None has run in public. We have not seen the
equivalent published by ISKRA, which is not proof that it lacks one.

### An alert has to earn its way out

One low-confidence detection never sends an alert, and a geostationary detection alone never does.
Every message is checked against a list of forbidden claims, so none can say that a fire is out or
that an area is safe on our own authority. If the kill switch cannot be read, nothing is sent.

*Check:* `server/src/core/alerts/alert-decision.ts` and its tests, `packages/contracts/src/never-send.ts`,
`server/src/app/dispatch-wiring.ts`, gates CI-3 and CI-10.

### The map says when it is blind

When the pipeline stops, the map says so, even if the cached page still loads normally. A quiet
satellite feed is described as quiet, not as "no fires".

*Check:* `web/src/ui/status/pick-banner.ts`, `web/src/ui/status/pick-banner.reachability.test.ts`.

### You can ask why, and you can leave

A user can ask why an alert was or was not sent and get the actual rule that decided it. The same
account can be exported and erased.

*Check:* `server/src/core/alerts/explain.ts`, `server/src/core/account-export/`,
`server/src/core/erasure/`. These need accounts, which stay off until the ЕООД exists (L-10).

**Not claimed as a difference:** permanent links and one identity per fire. We have both, but ISKRA
announced "one fire – one number" on 4 October 2026, so users will see them as equal.

## 4. Who to speak to, in order

1. **ISKRA**, before anyone else. Propose cooperation on one concrete thing.
2. **WWF Bulgaria**, for the volunteer and policy audience.
3. **Meteo Balkans**, for reach, once a live map can be shown.

These are one-to-one conversations, which the CP1 pause allows. Public promotion waits (GV-4).

## 5. Draft messages

**DRAFTS, not sent.** Translate into Bulgarian before use. Do not send a claim that is not true on
the day.

### To ISKRA

> Hello,
>
> We are building Fire Watch, a wildfire alert service for Bulgaria. Your map is faster and broader
> than ours, and we do not want to build a second one.
>
> We have put our work into the alert itself: when to send one, what it may say, and how a person
> can see why they got it. It is built and tested, but not live yet.
>
> Would you consider a small trial, where each fire in our alerts links to that fire on your map? If
> it is useful, we could then discuss sending alerts from your detections, on terms you set.
>
> Could we talk for 30 minutes in January?

### To WWF Bulgaria

> Hello,
>
> You have called for better wildfire monitoring in Bulgaria. We are building a free service that
> alerts people when satellites detect a fire near a place they choose. It states how old and how
> certain each detection is, and it never replaces 112.
>
> It is not live yet. We plan a small spring test with volunteer formations and would like your
> advice on what they need from an alert. If the test goes well, we would like to discuss a joint
> launch and data for your 2027 analysis.
>
> Could we show you the working version and hear what is missing?

### To Meteo Balkans

> Hello,
>
> You already share satellite fire images with your readers. We are building a free fire map that
> shows when each detection was made and warns when the data is out of date.
>
> Once it is live, would you like to try it on your site for one month? You would keep your
> audience and branding, and we would maintain the map.

## 6. Keep this honest

Re-read this page before each conversation. Update §2 when the first host is live, and remove a
difference from §3 if a competitor publishes the same thing or our own check fails.
