# commercialcleaninghopkins.com

Static HTML microsite (no build step, no framework) for a commercial cleaning
business serving Hopkins, MN and 8 surrounding West Metro towns. 43 content
pages plus 2 lead-capture forms wired to the CRM-QM API via a Vercel
serverless function.

## Structure

- Plain HTML files, one `index.html` per route (e.g. `/about/index.html` →
  `/about/`). No templating — each page is fully self-contained.
- `styles.css` — single global stylesheet, no preprocessor.
- `assets/js/lead-form.js` — vanilla JS, no dependencies. Handles UTM capture
  and form submission for both lead forms.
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

Two real forms POST to `/api/submit-lead`:
- `/contact/`
- `/request-a-quote/`

All other pages have smaller quote-teaser forms that GET-redirect to
`/request-a-quote/` (by design — not broken, just prefill/entry points).

`api/submit-lead.js` holds the CRM Bearer token via `process.env.CRM_API_TOKEN`.
**Never hardcode the token in source.** It must be set in Vercel project
environment variables (Production + Preview).

The CRM PushLead payload accepts a `questions[]` array of
`{question_id, answer_id}` pairs from a CRM-side questionnaire. **This
site's forms currently send `questions: []`** and fold the free-text fields
(sqft, space type, frequency, notes) into `customer.notes` instead. A lead
with `questions: []` and `appointments: []` is accepted today (verified
2026-08-26) **but the CRM dev team says both arrays are mandatory** — see
"CRM dev team answers" below. The minimal payload works on lenient
validation that may tighten.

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
- `number_of_quotes` should match the answer picked for QuesID 5.
- QuesID values are **not** sequential (1,2,3,4,10,5) — use them as
  returned.

### CRM dev team answers (received 2026-08-27)

The CRM dev team confirmed the `push_lead` contract by email:

- **`appointments[]` is mandatory** (≥ 1 entry). Date validation: the
  appointment date must be **≥ today + 2 days** AND fall on a **working day
  (Mon–Fri)**. `timeid` is a SCHEDULES ID `1–39`.
- **Almost every field is required.** Only `customer.email2` and
  `customer.notes` are optional — everything else in the body (`zip`,
  `industry`, all `customer.*` incl. `company_name`/`position`/`address`/
  `service_address`, all `questions`, `number_of_quotes`) is mandatory.
- **`number_of_quotes` = the number of appointment slots selected**
  (i.e. `appointments.length`), not the QuesID 5 answer.
- **`questions[]` types:** Type `C` (checkbox, e.g. QuesID 3) → `answer_id`
  is an array of strings; Type `S` (select) → `answer_id` is a single
  string. (Confirmed as we'd guessed.)
- **No dedupe on submit.** Every request creates a new lead. They may add
  dedupe in their panel later. Guard against double-submit client-side.
- **Validation-error response:** HTTP `400` with body
  `{"ResponseCode": "400", "ResponseMsg": "Incomplete data. All main and customer fields are required."}`
  (note: this is the *CRM's* shape — `api/submit-lead.js` translates upstream
  failures to its own `502 {ok:false,error:"Lead service unavailable"}`).
- **Rate limit:** 10 leads per minute.

**Implication:** the current live integration (`questions: []`,
`appointments: []`, only name/phone/email/notes populated) is being
accepted today but is **not compliant** with the documented contract — it
relies on lenient validation that could tighten. Full compliance requires
building the multi-step wizard (all 6 questions + industry picker + N
appointment date/time slots), matching the parent QuoteMasters site.

**Still awaited:** a canonical, fully-documented `push_lead` payload from
the dev team (every field, required/optional, types, date format, a
worked example with all 6 questions + multi-slot `appointments[]`). Build
the full form to that spec when it arrives; `api/crm-faq-reference.json`
already has the ID lists needed.

### CRM request contract (as sent by `api/submit-lead.js`)

- **Endpoint:** `POST https://thequotemasters.com/crm_api/api.php?action=push_lead`
- **Auth:** `Authorization: Bearer ${CRM_API_TOKEN}`
- **Fixed payload values:** `industry: 23`, `zip: "55343"` (Hopkins, MN),
  `number_of_quotes: "1"`, `questions: []`, `appointments: []`.
- **Name handling:** the single `name` field is split on whitespace —
  first token → `first_name`, remainder → `last_name` (or `"-"` if only one
  token).
- **Address:** the optional `city` field (only present on some teaser
  prefills) fills both `address` and `service_address`; defaults to
  `"Hopkins, MN"`.
- **`utm_source`:** whatever the client sends (see UTM tracking below).
- **Field length cap:** every string is trimmed and capped at 2000 chars.

### Server-side validation (returns `400 {ok:false,error}`)

- `name` — required, non-empty.
- `phone` — required; stripped to digits, must be ≥ 10 digits.
- `email` — optional; if present must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.

The client (`assets/js/lead-form.js`) enforces the **same three rules**
before it POSTs, so a well-behaved browser never triggers the server 400 —
it shows inline feedback instead. The server checks are the backstop for
direct/malformed requests. Keep the two regexes in sync if either changes.

### Response codes

| Code | Meaning |
|---|---|
| `200 {ok:true}` | Lead accepted by the CRM |
| `400 {ok:false,error}` | Client validation failed (see rules above) |
| `405 {ok:false,error}` | Non-POST method |
| `500 {ok:false,error:"Server not configured"}` | `CRM_API_TOKEN` missing |
| `502 {ok:false,error:"Lead service unavailable"}` | CRM upstream rejected the lead or was unreachable — details in the function's `console.error` log |

## UTM tracking

`assets/js/lead-form.js` captures `utm_source/medium/campaign/term/content`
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
1. Opening the page(s) directly / `python3 -m http.server` locally.
2. For form changes, checking `/api/submit-lead` responses in the Network
   tab — 400 for validation errors, 200 `{ok:true}` on success, 502 if the
   CRM upstream is unreachable.
3. Internal link integrity — no dedicated tool, re-run a link-crawl check
   before shipping large content changes (see git history around
   2026-08-18 for the approach used).

### Testing `api/submit-lead.js` locally without Vercel

The handler is a plain `module.exports = async (req, res) => {}`. You can
call it directly from a Node script with faked `req`/`res` objects — no
`vercel dev`, no `package.json` needed:

1. Create `.env.local` in the repo root with `CRM_API_TOKEN=<token>`
   (gitignored).
2. Write a throwaway script that loads that var into `process.env`,
   `require()`s `api/submit-lead.js`, and invokes it with
   `{ method: 'POST', body: {...} }` plus a stub `res` that records
   `status()` / `json()`.
3. Run the validation cases (missing name, short phone, bad email → 400)
   with no network, then optionally one **clearly-marked** live lead
   (e.g. `name: "TEST LEAD please ignore"`, notes flagging it as a test) to
   confirm the token + endpoint + payload shape all work → expect
   `200 {ok:true}`.
4. **Delete any test lead** you create from the CRM afterward.

This was done on 2026-08-26 — all validation cases and one live lead
passed, confirming the production token and CRM contract are correct.

### Secret hygiene

`CRM_API_TOKEN` is a live credential. If it is ever pasted into a chat,
logged, or otherwise exposed, **rotate it**: generate a new token in
CRM-QM, update the Vercel env var (Production + Preview) and any local
`.env.local`, then revoke the old one.
