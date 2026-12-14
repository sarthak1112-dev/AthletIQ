(function () {
  var $ = function (id) { return document.getElementById(id); };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function keyOf(email) { return email.trim().toLowerCase(); }

  /* ---------- Theme ---------- */
  (function applyTheme() {
    var saved = localStorage.getItem('darkMode');
    document.body.classList.toggle('dark-mode', saved === null ? true : saved === 'true');
  })();

  /* ---------- Load Real Community Stats ---------- */
  (async function loadStats() {
    if (!window.AthletIQ_API) return;
    try {
      var stats = await window.AthletIQ_API.getStats();
      if ($('statPlayers')) $('statPlayers').textContent = stats.players || 0;
      if ($('statCoaches')) $('statCoaches').textContent = stats.coaches || 0;
      if ($('statAgencies')) $('statAgencies').textContent = stats.agencies || 0;
    } catch (e) {}
  })();

  /* ---------- Storage ---------- */
  var store = {
    get: async function (k) {
      var raw = localStorage.getItem('athletiq:' + k);
      return raw ? JSON.parse(raw) : null;
    },
    set: async function (k, value) {
      localStorage.setItem('athletiq:' + k, JSON.stringify(value));
    }
  };

  async function hashPassword(email, password) {
    var text = keyOf(email) + ':' + password;
    var bytes = new TextEncoder().encode(text);
    var buffer = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buffer))
      .map(function (b) { return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function postJson(url, body) {
    var res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    var data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  /* ---------- Tabs ---------- */
  function showTab(which) {
    var create = which === 'create';
    $('panel-create').hidden = !create;
    $('panel-check').hidden = create;
    $('tab-create').setAttribute('aria-selected', create);
    $('tab-check').setAttribute('aria-selected', !create);
  }
  $('tab-create').onclick = function () { showTab('create'); };
  $('tab-check').onclick = function () { showTab('check'); };

  function showMsg(el, kind, text) {
    el.className = 'msg ' + kind;
    el.textContent = text;
    el.hidden = false;
  }

  /* ---------- Show / Hide Password ---------- */
  document.querySelectorAll('.toggle-pw').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = $(btn.getAttribute('data-target'));
      if (!input) return;
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      var icon = btn.querySelector('i');
      if (icon) icon.className = show ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
    });
  });

  /* ---------- Step 2 (code entry) state ---------- */
  var pendingForm = null;     // details typed in step 1, kept until the code is verified
  var resendTimer = null;

  function showOtpStep(on) {
    document.querySelector('.tabs').hidden = on;
    $('panel-otp').hidden = !on;
    if (on) {
      $('panel-create').hidden = true;
      $('panel-check').hidden = true;
    } else {
      showTab('create');
    }
  }

  function startResendCountdown(seconds) {
    var btn = $('resend-btn');
    clearInterval(resendTimer);
    var left = seconds;
    btn.disabled = true;
    btn.textContent = 'Resend code in ' + left + 's';
    resendTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(resendTimer);
        btn.disabled = false;
        btn.textContent = 'Resend code';
      } else {
        btn.textContent = 'Resend code in ' + left + 's';
      }
    }, 1000);
  }

  /* ---------- Step 1: send the code ---------- */
  $('create-btn').onclick = async function () {
    ['e-name', 'e-email', 'e-gender', 'e-age', 'e-pw', 'e-pw2'].forEach(function (i) {
      if ($(i)) $(i).textContent = '';
    });
    $('create-msg').hidden = true;

    var name = $('name').value.trim();
    var email = $('email').value.trim();
    var gender = $('gender') ? $('gender').value : '';
    var ageRaw = $('age') ? $('age').value.trim() : '';
    var age = Number(ageRaw);
    var pw = $('pw').value;
    var pw2 = $('pw2').value;
    var valid = true;

    if (name.length < 2) { $('e-name').textContent = 'Please enter your name.'; valid = false; }
    if (!EMAIL_RE.test(email)) { $('e-email').textContent = 'Enter a valid email address.'; valid = false; }
    if (!gender) { $('e-gender').textContent = 'Please select your gender.'; valid = false; }
    if (!ageRaw || !Number.isInteger(age) || age < 5 || age > 100) { $('e-age').textContent = 'Enter your age (5 to 100).'; valid = false; }
    if (pw.length < 8) { $('e-pw').textContent = 'Use at least 8 characters.'; valid = false; }
    if (pw !== pw2) { $('e-pw2').textContent = 'Passwords don’t match.'; valid = false; }
    if (!valid) return;

    var btn = $('create-btn');
    btn.disabled = true; btn.textContent = 'Sending code…';
    try {
      pendingForm = {
        name: name,
        email: email,
        role: $('role').value,
        gender: gender,
        age: age,
        password: pw,
        location: 'India'
      };
      var data = await postJson('/api/auth/send-code', pendingForm);

      $('otp').value = '';
      $('e-otp').textContent = '';
      $('otp-msg').hidden = true;
      $('otp-info').textContent = 'We sent a 6-digit code to ' + email + '. It expires in ' + (data.expiresInMinutes || 10) + ' minutes. Check your spam folder too.';
      showOtpStep(true);
      startResendCountdown(data.resendAfterSeconds || 60);
      $('otp').focus();
    } catch (e) {
      pendingForm = null;
      showMsg($('create-msg'), 'bad', (e && e.message) ? e.message : 'Couldn’t send the code. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Send verification code';
  };

  /* ---------- Step 2: verify the code and create the account ---------- */
  $('otp').addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 6);
  });
  $('otp').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') $('verify-btn').click();
  });

  $('verify-btn').onclick = async function () {
    $('e-otp').textContent = '';
    $('otp-msg').hidden = true;
    if (!pendingForm) { showOtpStep(false); return; }

    var code = $('otp').value.trim();
    if (!/^\d{6}$/.test(code)) { $('e-otp').textContent = 'Enter the 6-digit code from your email.'; return; }

    var btn = $('verify-btn');
    btn.disabled = true; btn.textContent = 'Verifying…';
    try {
      var form = pendingForm;
      await postJson('/api/auth/register', { email: form.email, code: code });

      var passwordHash = await hashPassword(form.email, form.password);
      await store.set(keyOf(form.email), {
        name: form.name,
        role: form.role,
        gender: form.gender,
        age: form.age,
        location: 'India',
        sport: '',
        position: '',
        height: '',
        weight: '',
        dominant: '',
        team: '',
        bio: '',
        passwordHash: passwordHash,
        createdAt: new Date().toISOString()
      });

      showMsg($('otp-msg'), 'ok', 'Email verified! Welcome, ' + form.name.split(' ')[0] + '! Redirecting to sign in…');
      pendingForm = null;
      $('name').value = $('email').value = $('pw').value = $('pw2').value = '';
      if ($('age')) $('age').value = '';
      clearInterval(resendTimer);
      setTimeout(function () { window.location.href = 'signin.html'; }, 1500);
      return;
    } catch (e) {
      showMsg($('otp-msg'), 'bad', (e && e.message) ? e.message : 'Couldn’t verify the code. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Verify and create account';
  };

  /* ---------- Resend / change email ---------- */
  $('resend-btn').onclick = async function () {
    if (!pendingForm) { showOtpStep(false); return; }
    $('otp-msg').hidden = true;
    var btn = $('resend-btn');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      var data = await postJson('/api/auth/send-code', pendingForm);
      showMsg($('otp-msg'), 'info', 'A new code is on its way.');
      startResendCountdown(data.resendAfterSeconds || 60);
    } catch (e) {
      showMsg($('otp-msg'), 'bad', (e && e.message) ? e.message : 'Couldn’t resend the code.');
      btn.disabled = false; btn.textContent = 'Resend code';
    }
  };

  $('change-email-btn').onclick = function () {
    clearInterval(resendTimer);
    pendingForm = null;
    showOtpStep(false);
  };

  /* ---------- Check Account ---------- */
  $('check-btn').onclick = async function () {
    $('e-check').textContent = '';
    $('check-msg').hidden = true;
    var email = $('check-email').value.trim();
    if (!EMAIL_RE.test(email)) { $('e-check').textContent = 'Enter a valid email address.'; return; }

    var btn = $('check-btn');
    btn.disabled = true; btn.textContent = 'Checking…';
    try {
      var acct = null;
      if (window.AthletIQ_API) {
        try { acct = await window.AthletIQ_API.getProfile(email); } catch (err) {}
      }
      if (!acct) acct = await store.get(keyOf(email));
      if (acct) {
        var roles = { player: 'player', coach: 'coach', agency: 'sports agency' };
        showMsg($('check-msg'), 'ok', 'Yes, an account exists for ' + email + ' (registered as a ' + (roles[acct.role] || 'member') + ').');
      } else {
        showMsg($('check-msg'), 'info', 'No account found for ' + email + '. You can create one in the first tab.');
      }
    } catch (e) {
      showMsg($('check-msg'), 'bad', 'Couldn’t run the check. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Check';
  };
  $('check-email').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') $('check-btn').click();
  });
})();