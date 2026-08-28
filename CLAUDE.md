# commercialcleaninghopkins.com

Static HTML microsite (no build step, no framework) for a commercial cleaning
business serving Hopkins, MN and 8 surrounding West Metro towns. 43 content
pages plus 2 lead-capture forms wired to the CRM-QM API via a Vercel
serverless function.

## Structure

- Plain HTML files, one `index.html` per route (e.g. `/about/index.html` →
  `/about/`). No templating — each page is fully self-contained.
- `styles.css` — single global stylesheet, no preprocessor.
- `assets/js/quote-wizard.js` — vanilla JS, no dependencies. The multi-step
  quote wizard used by **both** lead pages. Handles UTM capture, teaser-form
  prefill, per-step validation, sessionStorage draft persistence, and the
  CRM-shaped submit. This is the only client-side script on the site.
- `api/submit-lead.js` — Vercel serverless function (Node, CommonJS
  `module.exports`). Proxies lead submissions to the CRM-QM `push_lead`
  endpoint. This is the only server-side code in the project. Uses the Node
  global `fetch` (requires the Vercel Node 18+ runtime — no `node-fetch`
  dependency).
- `api/crm-faq-reference.json` — cached snapshot of the CRM `get_lead_faq`
  response (question/answer/industry/time-slot IDs). Reference only, not
  imported by any code. See "CRM questionnaire IDs" below.
- No `package.json`, no `node_modules`, no build step. Vercel serves the
  static files as-is and auto-detects `api/*.js` as serverless functions.
- `vercel.json` — security response headers only (HSTS, X-Frame-Options,
  nosniff, Referrer-Policy, Permissions-Policy). No routing/rewrite rules.
- Deployed on Vercel, connected directly to this GitHub repo. No CLI deploy
  step — push to `main` and Vercel builds it.

## Deployment

- **Vercel project:** `commercialcleaninghopkins`
  (`prj_YJBYvnLJlKXI0lorkwOp9sKRrXCD`), team `damien-team`.
- **Git:** GitHub `main` → Vercel auto-deploy. Every push to `main` ships to
  production. There is no staging branch; use Vercel Preview deploys (any
  non-`main` branch / PR) to test before merging.
- **Domains:** production is reached at `www.commercialcleaninghopkins.com`
  (per Vercel runtime logs). Confirm in Vercel → Domains which host is the
  canonical/primary one and how the apex vs `www` redirect is configured.
  Note the API's CORS `Access-Control-Allow-Origin` in `api/submit-lead.js`
  is hardcoded to the apex `https://commercialcleaninghopkins.com` — the
  real form POSTs are same-origin so this doesn't currently bite, but if the
  canonical host is `www`, update that header to match.
- **Runtime logs:** Vercel dashboard →
  `vercel.com/damien-team/commercialcleaninghopkins/logs`. Serverless
  invocations of `/api/submit-lead` log status codes there; `console.error`
  lines from the function (`submit-lead: ...`) show up as `level:"error"`.

## Environment variables

Set in **Vercel project settings → Environment Variables** (Production +
Preview). Never in the repo.

| Var | Purpose | Notes |
|---|---|---|
| `CRM_API_TOKEN` | Bearer token for the CRM-QM `push_lead` API | 128-char hex. Without it the function returns `500 {ok:false,error:"Server not configured"}` and logs `submit-lead: CRM_API_TOKEN is not configured`. **Confirmed set in Production as of 2026-08-26.** |

For **local testing**, put `CRM_API_TOKEN=...` in `.env.local` (gitignored —
covered by `.env*.local` in `.gitignore`). See "Testing" below.

## Lead forms

Both lead pages run the same multi-step quote wizard
(`assets/js/quote-wizard.js`) and POST to `/api/submit-lead`:
- `/contact/`
- `/request-a-quote/`

All other pages have smaller quote-teaser forms that GET-redirect to
`/request-a-quote/` (by design — not broken, just prefill/entry points).
The wizard reads `?name=&phone=&city=&sqft=` off that redirect and prefills
its details step.

`api/submit-lead.js` holds the CRM Bearer token via `process.env.CRM_API_TOKEN`.
**Never hardcode the token in source.** It must be set in Vercel project
environment variables (Production + Preview).

### The wizard

9 steps, driven by data at the top of `assets/js/quote-wizard.js`:

1–5. The five CRM questions (QuesID 1, 2, 3, 4, 10). QuesID 3 is the only
   optional one (multi-select checkboxes); the rest are required radios.
6. QuesID 5 — "how many companies to meet". **This choice sets how many
   appointment slots step 7 renders.**
7. N date + time pickers. The date input's `min` is the first bookable
   weekday; picking a weekend, a too-soon date, or two same-day slots less
   than 90 minutes apart is rejected inline.
8. Industry dropdown (42 options) + company/first/last/position/address/
   phone/email fields.
9. Review summary + consent checkbox + Confirm.

Other behaviour: sessionStorage draft persistence (survives refresh; stale
appointment dates are dropped on load), double-submit guard, UTM capture,
`<noscript>` fallback pointing at the phone number.

Because QuesID 1/2/4/10/5 are all required, `questions[]` can never be
submitted empty — which the CRM requires (see below).

### CRM questionnaire IDs — `api/crm-faq-reference.json`

The `get_lead_faq` endpoint
(`GET https://thequotemasters.com/crm_api/api.php?action=get_lead_faq`, same
Bearer token) returns every question ID, answer ID, industry ID, and
appointment time-slot ID. A cached snapshot is committed at
`api/crm-faq-reference.json` (fetched 2026-08-26). It contains no secrets.
**It is a snapshot, not live** — the CRM treats `get_lead_faq` as the
source of truth, so re-fetch and re-commit if the questionnaire changes, or
have `api/submit-lead.js` call it at runtime and cache the result rather
than hardcoding IDs.

Question/answer map (from that snapshot):

| QuesID | Type | Question | Answer IDs |
|---|---|---|---|
| `1` | S (single) | Times per week the facility needs cleaning | 103=1x … 109=7x |
| `2` | S | Current cleaning arrangement | 201 in-house / 202 outsourced / 203 new company / 204 relocating / 205 opening new location |
| `3` | **C (multi — `answer_id` is an array)** | What current cleaners are doing wrong | 301–306, 308, 309, 310, 311 (no 307) |
| `4` | S | Rate current service 1–5 | 401=1 … 405=5 |
| `5` | S | How many quotes/cleaners to meet (2–5) | 501=1 … 505=5 |
| `10` | S | When cleaners should come | 802 during the day / 803 after hours / 804 flexible |

- `industry` is an int, IDs 1–43 (commercial cleaning parent site uses
  `23` = "Distribution center" as the default here). Full list in the
  reference file.
- `appointments[]` entries are `{date: "YYYY-MM-DD", timeid: "<1–39>"}`.
  39 time slots, 08:00 am–05:45 pm, in the `SCHEDULES` array.
- `appointments[]` entries are `{date: "YYYY-MM-DD", timeid: "<1–39>"}`.
  39 time slots, 08:00 am–05:45 pm, in the `SCHEDULES` array.
- QuesID values are **not** sequential (1,2,3,4,10,5) — use them as
  returned.

### ⚠ The published API PDF is WRONG — use this instead

**The quote-count key is `num_of_quotes`, NOT `number_of_quotes`.** The
CRM-QM API PDF documents `number_of_quotes`, and its own printed example
payload is **rejected verbatim** by the live endpoint. Verified by direct
probing 2026-08-28:

| Payload | CRM response |
|---|---|
| PDF's printed example, verbatim | `404 Incomplete data` |
| Ours with `number_of_quotes` | `404 Incomplete data` |
| Ours with **`num_of_quotes`** | **`201 Lead pushed successfully!`** |

**Success is `ResponseCode: 201`, not `200`.** Code that only accepts `200`
will report failure on every successful lead.

### CRM contract as VERIFIED against the live endpoint (2026-08-28)

Established by sending real probe payloads, not from documentation:

| Rule | Status |
|---|---|
| `questions[]` must be **non-empty** | enforced — empty ⇒ `404` |
| `appointments[]` must be **non-empty** | enforced — empty ⇒ `404` |
| `customer.company_name` non-blank | enforced — blank ⇒ `404` |
| `customer.position` non-blank | enforced — blank ⇒ `404` |
| Appointment date ≥ today+2 **and** Mon–Fri | enforced |
| `timeid` in 1–39 | enforced |
| `customer.service_address` | **optional** (dev team said required — they were wrong) |
| `customer.notes` | optional |
| All 6 questions required | **No** — one question is enough |
| `num_of_quotes` == `appointments.length` | **Not enforced** (we keep them matched anyway) |

Where this contradicts the dev team's 2026-08-27 email, **the live probe
wins** — it is what the server actually does.

Unverified (taken from the dev team, not tested): no submit-time dedupe,
rate limit 10 leads/min.

### CRM request contract (as sent by `api/submit-lead.js`)

- **Endpoint:** `POST https://thequotemasters.com/crm_api/api.php?action=push_lead`
- **Auth:** `Authorization: Bearer ${CRM_API_TOKEN}`
- **Fixed value:** `zip: "55343"` (Hopkins, MN). Everything else comes from
  the wizard.
- **`num_of_quotes`:** set to `appointments.length`.
- **`service_address`:** falls back to `address` when not supplied.
- **`utm_source`:** whatever the client sends (see UTM tracking below).
- **Field length cap:** every string is trimmed and capped at 2000 chars.
- **Phone:** stripped to digits before sending.

The handler accepts **only** the wizard's shape (a `customer` object). The
old flat `{name, phone, email, sqft, ...}` payload and its
`assets/js/lead-form.js` client were removed on 2026-08-28 — the CRM
rejects that shape now, so keeping it would have been a trap.

### Server-side validation (returns `400 {ok:false,error}`)

`api/submit-lead.js` mirrors every CRM rule so bad data is rejected before
it reaches the upstream:

- `customer` must be an object (rejects the old flat payload shape).
- `first_name`, `last_name`, `company_name`, `position` — required,
  non-blank.
- `phone` — required; stripped to digits, must be ≥ 10 digits.
- `email` — **required**, must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
- `email2` — optional; validated only if present.
- `industry` — required, must be a positive integer.
- `questions[]` — each entry needs a `question_id` and a non-empty
  `answer_id` (string, or array for type `C`). Max 20 entries.
- `appointments[]` — ≥ 1 and ≤ 5 entries; each date `YYYY-MM-DD`, a real
  date, a weekday, and ≥ today+2 (compared in **UTC** so it doesn't drift
  with the serverless region); each `timeid` an integer 1–39.
- **Same-day appointment spacing** — two slots on the same date must be
  ≥ 90 minutes apart (`MIN_SAME_DAY_GAP_MINUTES`). Each slot is a different
  cleaning company walking the facility and a walkthrough runs 20–40
  minutes, so back-to-back bookings collide. **This is our rule, not the
  CRM's** — the CRM happily accepts adjacent slots. Different dates are
  unrestricted.

> **Slot ID → time is not linear.** IDs 1–37 are 08:00am on a 15-minute
> grid, but there is no 05:15pm: ID 38 is 05:30pm and 39 is 05:45pm. Any
> code converting an ID to a time must special-case 38/39 —
> `480 + (id-1)*15` is wrong for those two. Both `slotMinutes()`
> implementations (client and server) handle this and are verified against
> `api/crm-faq-reference.json`.

The wizard enforces the same rules per step, so a well-behaved browser
never triggers a server 400 — it shows inline feedback instead. The server
checks are the backstop for direct/malformed requests. **Keep the two in
sync if either changes.**

### Response codes

| Code | Meaning |
|---|---|
| `200 {ok:true}` | Lead accepted by the CRM (upstream `ResponseCode` 200 or **201**) |
| `400 {ok:false,error}` | Client validation failed (see rules above) |
| `405 {ok:false,error}` | Non-POST method |
| `500 {ok:false,error:"Server not configured"}` | `CRM_API_TOKEN` missing |
| `502 {ok:false,error:"Lead service unavailable"}` | CRM upstream rejected the lead or was unreachable — details in the function's `console.error` log |

A `502` in production almost always means the payload violated a CRM rule.
The `console.error` line carries the upstream `ResponseCode`/`ResponseMsg`
— `404 "Incomplete data. All main and customer fields are required."` is
the CRM's catch-all for any missing/blank required field.

## UTM tracking

`assets/js/quote-wizard.js` captures `utm_source/medium/campaign/term/content`
from the URL on page load, persists them in `sessionStorage`, and sends
`utm_source` (or referrer hostname, or `"direct"`) with every lead. No
analytics/GTM is installed — this is capture-and-forward only, values land
in the CRM's `utm_source` field per lead.

## Conventions

- No console.log/debug output in shipped JS.
- No secrets, API keys, or tokens ever committed — see `.gitignore` for env
  file exclusions.
- Every page keeps the same header/nav/footer markup verbatim — copy an
  existing page as the starting point for any new page rather than
  reconstructing chrome by hand.
- Phone number (866) 958-8773 and email ops@thequotemasters.com must match
  exactly across every page — this was QA'd once already (see QA.md), don't
  reintroduce drift.
- No testimonials, star ratings, or Review/AggregateRating schema — content
  policy for this build, not a technical constraint.

## Testing

No automated test suite (static content site). Verify changes by:
1. Content-only pages: `python3 -m http.server` is fine.
2. **Anything touching the wizard needs a live `/api/submit-lead`** —
   `python3 -m http.server` serves static files only, so the form will fail.
   Use the local dev server described below.
3. Internal link integrity — no dedicated tool, re-run a link-crawl check
   before shipping large content changes (see git history around
   2026-08-18 for the approach used).

### Testing `api/submit-lead.js` locally without Vercel

The handler is a plain `module.exports = async (req, res) => {}`, so it can
be driven directly — no `vercel dev`, no `package.json`.

**Validation only, no network:** write a throwaway Node script that sets
`process.env.CRM_API_TOKEN`, `require()`s the handler, and calls it with
`{ method: 'POST', body: {...} }` plus a stub `res` recording
`status()`/`json()`. Every invalid case returns before any fetch.

**Full browser testing:** write a small `http.createServer` script that
serves the repo's static files *and* routes `POST /api/submit-lead` into
the handler. Load `.env.local` into `process.env` first. Add a `DRY_RUN`
flag that monkey-patches `global.fetch` to intercept the CRM call, log the
payload, and return a fake `{ResponseCode:'201'}` — that exercises the whole
path (browser → wizard → validation → payload build) **without creating
real leads**. Only switch to live mode for a final confirmation.

**When sending live test leads:** mark them unmistakably
(`company_name: "TEST IGNORE"`, a `555` phone, notes saying it's a test, a
distinctive `utm_source`) and **delete them from the CRM afterward**. The
CRM does not dedupe — every request creates a lead.

Done 2026-08-28: 31 offline validation cases plus live submissions with 2
and 3 appointment slots, all passing.

### Secret hygiene

`CRM_API_TOKEN` is a live credential. If it is ever pasted into a chat,
logged, or otherwise exposed, **rotate it**: generate a new token in
CRM-QM, update the Vercel env var (Production + Preview) and any local
`.env.local`, then revoke the old one.
