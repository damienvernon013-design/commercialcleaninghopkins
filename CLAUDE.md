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
- `api/submit-lead.js` — Vercel serverless function (Node). Proxies lead
  submissions to the CRM-QM `push_lead` endpoint. This is the only
  server-side code in the project.
- Deployed on Vercel, connected directly to this GitHub repo. No CLI deploy
  step — push to `main` and Vercel builds it.

## Lead forms

Two real forms POST to `/api/submit-lead`:
- `/contact/`
- `/request-a-quote/`

All other pages have smaller quote-teaser forms that GET-redirect to
`/request-a-quote/` (by design — not broken, just prefill/entry points).

`api/submit-lead.js` holds the CRM Bearer token via `process.env.CRM_API_TOKEN`.
**Never hardcode the token in source.** It must be set in Vercel project
environment variables (Production + Preview).

The CRM PushLead payload expects `questions`/`answers` IDs from a
CRM-side questionnaire that this site doesn't currently expose to visitors.
Form fields (sqft, space type, frequency, notes) are concatenated into the
`customer.notes` field instead of mapped to `questions[]`. If the CRM
questionnaire IDs become available, wire them into `api/submit-lead.js`.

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
