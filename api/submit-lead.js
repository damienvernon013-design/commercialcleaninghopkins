// Vercel serverless function — proxies lead submissions to the CRM-QM PushLead API.
// Keeps the Bearer token server-side only; never exposed to the browser.

const CRM_ENDPOINT = 'https://thequotemasters.com/crm_api/api.php?action=push_lead';
const MAX_FIELD_LENGTH = 2000;
const ZIP_DEFAULT = '55343'; // Hopkins, MN

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function clean(value) {
  return isNonEmptyString(value) ? value.trim().slice(0, MAX_FIELD_LENGTH) : '';
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://commercialcleaninghopkins.com');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const token = process.env.CRM_API_TOKEN;
  if (!token) {
    console.error('submit-lead: CRM_API_TOKEN is not configured');
    res.status(500).json({ ok: false, error: 'Server not configured' });
    return;
  }

  const body = req.body || {};

  const name = clean(body.name);
  const phone = clean(body.phone).replace(/[^\d]/g, '');
  const email = clean(body.email);

  if (!isNonEmptyString(name)) {
    res.status(400).json({ ok: false, error: 'Name is required' });
    return;
  }
  if (phone.length < 10) {
    res.status(400).json({ ok: false, error: 'A valid phone number is required' });
    return;
  }
  if (email && !isValidEmail(email)) {
    res.status(400).json({ ok: false, error: 'Email address is invalid' });
    return;
  }

  const notesParts = [];
  if (isNonEmptyString(body.sqft)) notesParts.push(`Sq ft: ${clean(body.sqft)}`);
  if (isNonEmptyString(body.spaceType)) notesParts.push(`Space type: ${clean(body.spaceType)}`);
  if (isNonEmptyString(body.frequency)) notesParts.push(`Preferred frequency: ${clean(body.frequency)}`);
  if (isNonEmptyString(body.notes)) notesParts.push(clean(body.notes));

  const nameParts = name.split(/\s+/);
  const firstName = nameParts[0] || name;
  const lastName = nameParts.slice(1).join(' ') || '-';

  const payload = {
    zip: ZIP_DEFAULT,
    customer: {
      company_name: '',
      first_name: firstName,
      last_name: lastName,
      position: '',
      phone: phone,
      email: email || '',
      email2: '',
      address: clean(body.city) || 'Hopkins, MN',
      service_address: clean(body.city) || 'Hopkins, MN',
      notes: notesParts.join(' | ').slice(0, MAX_FIELD_LENGTH),
    },
    industry: 23,
    questions: [],
    appointments: [],
    number_of_quotes: '1',
    utm_source: clean(body.utmSource),
  };

  try {
    const crmResponse = await fetch(CRM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const text = await crmResponse.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }

    if (!crmResponse.ok) {
      console.error('submit-lead: CRM rejected lead', crmResponse.status, parsed);
      res.status(502).json({ ok: false, error: 'Lead service unavailable' });
      return;
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('submit-lead: request to CRM failed', err);
    res.status(502).json({ ok: false, error: 'Lead service unavailable' });
  }
};
