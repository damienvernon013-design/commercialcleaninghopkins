# Handoff — commercialcleaninghopkins.com

**Status: READY TO LAUNCH**

Static 43-page HTML microsite for Hopkins Commercial Cleaning, deployed on
Vercel and connected to GitHub `main` for auto-deploy. No CLI deploy step —
push to `main` and Vercel builds it.

---

## What was done this session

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

## What was NOT done (explicitly out of scope this session)

- **No testing** — per instruction, no CRM integration test was run end to
  end (would require a live `CRM_API_TOKEN` and would create a real lead in
  production CRM). The proxy function was reviewed for correctness but not
  exercised against the live API.
- **No CLI/Vercel deploy verification** — repo is already connected to
  Vercel; pushing to `main` triggers the build. Nobody ran `vercel` locally.
- **No CRM questions[] mapping** — the CRM's `push_lead` schema supports a
  structured `questions`/`answer_id` array tied to an industry
  questionnaire, but no ID mapping for this business's questions was
  provided. If/when the CRM team shares the question/answer ID list, update
  `api/submit-lead.js` to populate `questions[]` instead of folding
  everything into `notes`.

## Required before traffic hits the contact/quote forms

- [ ] **Set `CRM_API_TOKEN` in Vercel project environment variables**
      (Production and Preview) — the code will 500 with "Server not
      configured" until this is set. The token value is in the CRM-QM API
      doc supplied for this build; do not commit it to the repo.
- [ ] Confirm the Vercel project has `api/submit-lead.js` deployed as a
      serverless function (should be automatic — no config needed beyond
      the env var).
- [ ] Send one real test lead from the live `/request-a-quote/` page after
      deploy and confirm it lands in the CRM.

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
| Domain | commercialcleaninghopkins.com |
| Phone | (866) 958-8773 |
| Email | ops@thequotemasters.com |
| Pages | 43 content pages + 2 wired lead forms |
| Hosting | Vercel, connected to GitHub `main` |
| New in this session | `api/submit-lead.js`, `assets/js/lead-form.js`, `vercel.json`, `.gitignore` |
| Secret required | `CRM_API_TOKEN` (Vercel env var — not in repo) |
