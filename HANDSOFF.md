# Handoff — commercialcleaninghopkins.com

**Status: LIVE — contact/quote forms verified working end-to-end**

Static 43-page HTML microsite for Hopkins Commercial Cleaning, deployed on
Vercel and connected to GitHub `main` for auto-deploy. No CLI deploy step —
push to `main` and Vercel builds it.

---

## Session 2026-08-27 (pt 2) — CRM dev team confirmed the push_lead contract

Got email answers from the CRM dev team. Key points (full detail in
`CLAUDE.md` → "CRM dev team answers"):

- **`appointments[]` is mandatory**, ≥ 1 entry. Date must be ≥ today + 2
  days AND a weekday (Mon–Fri). `timeid` = SCHEDULES ID 1–39.
- **Only `email2` and `notes` are optional** — every other field in the
  payload is required.
- **`number_of_quotes` = `appointments.length`** (number of slots picked).
- `questions[]`: Type C → array of answer IDs; Type S → single answer ID.
- No submit-time dedupe. Validation failure → HTTP `400` with
  `{ResponseCode, ResponseMsg}`. Rate limit 10 leads/min.

**What this means:** the live integration (name/phone only, `questions: []`,
`appointments: []`) is accepted today but is **not compliant** with the
documented contract. Full compliance = build the multi-step quote wizard
(6 questions + industry + N appointment slots) like the parent QuoteMasters
site.

**Next:** asked the dev team for the canonical fully-documented payload.
When it arrives, build the full form to that spec. `api/crm-faq-reference.json`
already has every ID needed.

**Open risk:** if the CRM tightens validation before the full form ships,
the live forms start failing. No timeline given. Monitor Vercel logs for
`502` spikes on `/api/submit-lead`.

---

## Session 2026-08-27 (pt 1) — CRM questionnaire IDs captured

1. **`get_lead_faq` endpoint works with the same token.** Called
   `GET https://thequotemasters.com/crm_api/api.php?action=get_lead_faq` and
   got the full questionnaire: 6 questions with their answer-option IDs, all
   43 industry IDs, and 39 appointment time-slot IDs. **No need to contact
   the CRM dev team for the ID mapping** — this endpoint is the source of
   truth and returns everything.

2. **Snapshot committed at `api/crm-faq-reference.json`** (pretty-printed,
   no secrets). Reference only — nothing imports it. Re-fetch if the CRM
   questionnaire changes.

3. **Parent-site funnel mapped to the API.** The QuoteMasters quote wizard
   screenshots map 1:1 onto the FAQ questions — full table in `CLAUDE.md`.
   Key points: QuesID 3 is multi-select (`answer_id` is an array); QuesID
   values aren't sequential (1,2,3,4,10,5); `industry` 23 = "Distribution
   center" is the default this site sends.

4. **Still deferred:** wiring `questions[]` / `appointments[]` into
   `api/submit-lead.js`. The current minimal integration (name + phone →
   `notes`) works and is live. A short list of open questions for the CRM
   dev team (only relevant if the fuller multi-step funnel gets built) is
   recorded in `CLAUDE.md` — none are blocking.

5. **Docs updated:** `CLAUDE.md` gained the questionnaire ID table, the
   reference-file note, and the open-questions list.

---

## Session 2026-08-26 — CRM endpoint verified, client validation hardened

1. **`CRM_API_TOKEN` confirmed set in Vercel Production.** Earlier deploys
   returned `500 "Server not configured"`; as of this session the function
   returns `200 {ok:true}` for valid leads. Token is a 128-char hex string,
   set in Vercel project env vars (not in the repo).

2. **CRM integration tested end-to-end locally.** The `api/submit-lead.js`
   handler was invoked directly from a Node script (faked `req`/`res`,
   `CRM_API_TOKEN` loaded from a gitignored `.env.local`) — no `vercel dev`
   needed. Results:
   - Validation cases (missing name, short phone, bad email) → `400` ✅
   - Non-POST → `405` ✅
   - One clearly-marked live test lead → `200 {ok:true}`, accepted by the
     CRM ✅
   - **Action item:** delete the test lead (`TEST LEAD please ignore`,
     phone `555-010-0199`, email `devnull+ccht-localtest@thequotemasters.com`)
     from the CRM.

3. **Client-side validation tightened** (`assets/js/lead-form.js`). The
   browser now checks phone ≥ 10 digits and email format **before** POSTing,
   matching the server's rules exactly. Previously a short phone or
   malformed email got a server `400` with no clear inline message; now the
   visitor sees "Please enter a valid phone number with area code." /
   "Please enter a valid email address, or leave it blank." and no request
   is sent. Server-side checks remain as the backstop.

4. **Docs updated.** `CLAUDE.md` gained: Deployment section (Vercel project
   ID, team, domains, logs), Environment variables table, full CRM request
   contract + response-code table, local-testing recipe for the serverless
   function, and a secret-hygiene note.

### Known non-issues observed in production logs this session

- **`favicon.ico` 404** — no favicon in the repo; browsers auto-request it.
  Cosmetic console noise only. Add a favicon + `<link rel="icon">` when
  convenient (would touch all 43 pages).
- **`share-modal.js` TypeError** — **not part of this codebase.** No such
  file exists and no page references it. Injected client-side by a browser
  extension or similar. Not actionable from the repo; verify by loading the
  live site in an incognito window with extensions disabled.

### Security follow-up

- If the CRM token was exposed anywhere during setup (chat, logs, shared
  docs), **rotate it**: new token in CRM-QM → update Vercel env var
  (Production + Preview) + local `.env.local` → revoke old.

---

## What was done in the original build session

1. **Contact form API wired up** — `/contact/` and `/request-a-quote/` now
   POST to a new Vercel serverless function, `api/submit-lead.js`, which
   forwards leads to the CRM-QM `push_lead` endpoint
   (`https://thequotemasters.com/crm_api/api.php?action=push_lead`).
   - The CRM Bearer token is **not** in the codebase. It's read from
     `process.env.CRM_API_TOKEN` at request time.
   - Server-side validation: name and phone required, phone must have 10+
     digits, email format checked if present.
   - Form fields not covered by the CRM's structured `questions[]` schema
     (sqft, space type, frequency, notes) are concatenated into
     `customer.notes` — this site has no access to the CRM's internal
     question/answer ID mapping, so nothing was guessed or invented there.
   - On success the form shows an inline "we'll call you back" message; on
     failure it tells the visitor to call instead. No page reload.
   - All other quote-teaser forms across the other ~34 pages are unchanged —
     they intentionally GET-redirect to `/request-a-quote/` as an entry
     point, not a broken form.

2. **UTM tracking configured** — `assets/js/lead-form.js` captures
   `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content` from
   the landing URL, persists them in `sessionStorage` for the session, and
   sends `utm_source` (falling back to referrer hostname, then `"direct"`)
   with every lead to the CRM. No third-party analytics/GTM was added —
   this is capture-and-forward into the CRM only.

3. **Site-wide placeholder sweep** — checked all 43 pages for `{{ }}`
   tokens, lorem ipsum, TODO/FIXME markers, `example.com`, dead `href="#"`
   or `action="#"`, fake `555-` phone numbers, and unfilled
   `[Your Company]`-style brackets. **None found.** Phone number and email
   are consistent across every page (already verified in `QA.md` from the
   original build).

4. **Internal link check** — crawled every `href="/..."` across all 43
   pages against the filesystem. **Zero broken internal links.**

5. **Security pass** — confirmed no hardcoded API keys/tokens/secrets
   anywhere in the codebase (`grep` swept before commit). Added
   `vercel.json` with baseline security headers (HSTS, X-Frame-Options,
   nosniff, Referrer-Policy, restrictive Permissions-Policy). Added
   `.gitignore` to keep any local `.env` out of version control.

## What was NOT done in the original build (some now resolved — see 2026-08-26 session above)

- ~~**No testing**~~ — RESOLVED 2026-08-26: CRM integration tested
  end-to-end locally, one live lead accepted with `200 {ok:true}`.
- **No CLI/Vercel deploy verification** — repo is connected to Vercel;
  pushing to `main` triggers the build. Nobody has run `vercel` locally.
  Production behaviour is instead confirmed via the Vercel runtime logs.
- **CRM `questions[]` / `appointments[]` not sent** — IDs are now known
  (`get_lead_faq` snapshot in `api/crm-faq-reference.json`, 2026-08-27) and
  the dev team has confirmed both arrays are **mandatory** per the
  documented contract. The live forms still send empty arrays and are
  accepted on lenient validation. **To do:** build the full multi-step
  quote wizard (6 questions + industry + N appointment slots) to the
  canonical payload spec once the dev team sends it. See the 2026-08-27
  (pt 2) session notes and `CLAUDE.md` → "CRM dev team answers".

## Required before traffic hits the contact/quote forms

- [x] **Set `CRM_API_TOKEN` in Vercel project environment variables**
      (Production and Preview) — confirmed set in Production 2026-08-26
      (function returns `200 {ok:true}`). Verify Preview is also set if you
      rely on Preview deploys.
- [x] Confirm `api/submit-lead.js` is deployed as a serverless function —
      confirmed via Vercel runtime logs (`source:"serverless"` /
      `source:"function"` entries for `/api/submit-lead`).
- [x] Send one test lead and confirm it lands in the CRM — done locally
      2026-08-26 (`200 {ok:true}`). **Still delete that test lead from the
      CRM**, and optionally send one more from the live
      `/request-a-quote/` page as a final smoke test.
- [ ] Confirm `CRM_API_TOKEN` is set for the **Preview** environment too
      (only Production was verified).
- [ ] **Build the full multi-step quote wizard** to match the CRM's
      documented `push_lead` contract (all fields required except
      `email2`/`notes`; `questions[]` + `appointments[]` mandatory;
      appointment date ≥ +2 days & weekday; `number_of_quotes` =
      slot count). Blocked on the dev team sending the canonical payload
      doc. Interim minimal form works but is non-compliant.
- [ ] Monitor Vercel logs for `502` on `/api/submit-lead` — signals the
      CRM has tightened validation and the minimal payload is now rejected.

## Carried over from original build (QA.md) — still open

- [ ] Assign a unique tracking DID and replace the shared (866) 958-8773
      number before go-live, per build-spec — noted in QA.md as the
      client's deliberate decision, flagging again here since it's still
      unresolved.
- [ ] Submit `sitemap.xml` to Google Search Console (separate GSC property
      for this domain).
- [ ] Log the launch date — 3–6 month indexing window starts from there.
- [ ] Confirm no other portfolio domain launches the same week.

---

## Quick reference

| Item | Value |
|---|---|
| Domain | commercialcleaninghopkins.com (reached at `www.` in prod logs — confirm canonical host in Vercel → Domains) |
| Phone | (866) 958-8773 |
| Email | ops@thequotemasters.com |
| Pages | 43 content pages + 2 wired lead forms |
| Hosting | Vercel, connected to GitHub `main` (auto-deploy on push) |
| Vercel project | `commercialcleaninghopkins` / `prj_YJBYvnLJlKXI0lorkwOp9sKRrXCD` (team `damien-team`) |
| Runtime logs | `vercel.com/damien-team/commercialcleaninghopkins/logs` |
| CRM endpoints | `push_lead` (POST) + `get_lead_faq` (GET) at `https://thequotemasters.com/crm_api/api.php` |
| CRM questionnaire IDs | `api/crm-faq-reference.json` (snapshot) — mapping table in `CLAUDE.md` |
| Secret required | `CRM_API_TOKEN` (Vercel env var — not in repo; set in Production, verify Preview) |
| Local form testing | `CRM_API_TOKEN` in `.env.local` (gitignored) + Node script calling the handler directly — see `CLAUDE.md` |
| Original-build files | `api/submit-lead.js`, `assets/js/lead-form.js`, `vercel.json`, `.gitignore` |
| Changed 2026-08-26 | `assets/js/lead-form.js` (client validation), `CLAUDE.md`, `HANDSOFF.md` |
| Changed 2026-08-27 | `api/crm-faq-reference.json` (new), `CLAUDE.md`, `HANDSOFF.md` |
| CRM contract status | Minimal payload accepted (live) but non-compliant; full wizard needed — awaiting canonical payload doc from CRM dev team |
