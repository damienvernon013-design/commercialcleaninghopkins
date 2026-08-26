(function () {
  'use strict';

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var STORAGE_KEY = 'qm_utm_params';
  var MIN_PHONE_DIGITS = 10;
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function captureUtmParams() {
    var params = new URLSearchParams(window.location.search);
    var found = {};
    var hasAny = false;

    UTM_KEYS.forEach(function (key) {
      var value = params.get(key);
      if (value) {
        found[key] = value.slice(0, 255);
        hasAny = true;
      }
    });

    if (hasAny) {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(found));
      } catch (e) {
        // sessionStorage unavailable (private browsing); ignore
      }
      return found;
    }

    try {
      var stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      // ignore
    }

    return {};
  }

  function buildUtmSource(utm) {
    if (utm.utm_source) return utm.utm_source;
    if (document.referrer) {
      try {
        return new URL(document.referrer).hostname;
      } catch (e) {
        return '';
      }
    }
    return 'direct';
  }

  function setStatus(form, message, isError) {
    var status = form.querySelector('.form-status');
    if (!status) {
      status = document.createElement('p');
      status.className = 'form-status';
      form.appendChild(status);
    }
    status.textContent = message;
    status.classList.toggle('form-status-error', !!isError);
    status.classList.toggle('form-status-success', !isError);
  }

  function handleSubmit(form, utm) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var submitBtn = form.querySelector('button[type="submit"]');
      var formData = new FormData(form);

      var payload = {
        name: (formData.get('name') || '').toString().trim(),
        phone: (formData.get('phone') || '').toString().trim(),
        email: (formData.get('email') || '').toString().trim(),
        city: (formData.get('city') || '').toString().trim(),
        sqft: (formData.get('sqft') || '').toString().trim(),
        spaceType: (formData.get('type') || '').toString().trim(),
        frequency: (formData.get('frequency') || '').toString().trim(),
        notes: (formData.get('notes') || '').toString().trim(),
        utmSource: buildUtmSource(utm),
      };

      if (!payload.name || !payload.phone) {
        setStatus(form, 'Please fill in your name and phone number.', true);
        return;
      }

      if (payload.phone.replace(/\D/g, '').length < MIN_PHONE_DIGITS) {
        setStatus(form, 'Please enter a valid phone number with area code.', true);
        return;
      }

      if (payload.email && !EMAIL_PATTERN.test(payload.email)) {
        setStatus(form, 'Please enter a valid email address, or leave it blank.', true);
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalText = submitBtn.dataset.originalText || submitBtn.textContent;
        submitBtn.textContent = 'Sending...';
      }
      setStatus(form, '', false);

      fetch('/api/submit-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (response) {
          return response.json().then(function (data) {
            return { ok: response.ok, data: data };
          });
        })
        .then(function (result) {
          if (result.ok && result.data.ok) {
            form.reset();
            setStatus(form, "Thanks — we've got your request and will call you back the next business day.", false);
          } else {
            setStatus(form, (result.data && result.data.error) || 'Something went wrong. Please call us instead.', true);
          }
        })
        .catch(function () {
          setStatus(form, 'Something went wrong. Please call us instead.', true);
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.originalText;
          }
        });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var utm = captureUtmParams();
    var forms = document.querySelectorAll('form[data-lead-form]');
    forms.forEach(function (form) {
      handleSubmit(form, utm);
    });
  });
})();
