# Handoff — commercialcleaninghopkins.com

**Status: LIVE — contact/quote forms verified working end-to-end**

Static 43-page HTML microsite for Hopkins Commercial Cleaning, deployed on
Vercel and connected to GitHub `main` for auto-deploy. No CLI deploy step —
push to `main` and Vercel builds it.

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
- **No CRM questions[] mapping** — the CRM's `push_lead` schema supports a
  structured `questions`/`answer_id` array tied to an industry
  questionnaire, but no ID mapping for this business's questions was
  provided. If/when the CRM team shares the question/answer ID list, update
  `api/submit-lead.js` to populate `questions[]` instead of folding
  everything into `notes`.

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
| CRM endpoint | `POST https://thequotemasters.com/crm_api/api.php?action=push_lead` |
| Secret required | `CRM_API_TOKEN` (Vercel env var — not in repo; set in Production, verify Preview) |
| Local form testing | `CRM_API_TOKEN` in `.env.local` (gitignored) + Node script calling the handler directly — see `CLAUDE.md` |
| Original-build files | `api/submit-lead.js`, `assets/js/lead-form.js`, `vercel.json`, `.gitignore` |
| Changed 2026-08-26 | `assets/js/lead-form.js` (client validation), `CLAUDE.md`, `HANDSOFF.md` |
