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

  /* ---------- Create Account ---------- */
  $('create-btn').onclick = async function () {
    ['e-name', 'e-email', 'e-gender', 'e-pw', 'e-pw2'].forEach(function (i) {
      if ($(i)) $(i).textContent = '';
    });
    $('create-msg').hidden = true;

    var name = $('name').value.trim();
    var email = $('email').value.trim();
    var gender = $('gender') ? $('gender').value : '';
    var pw = $('pw').value;
    var pw2 = $('pw2').value;
    var valid = true;

    if (name.length < 2) { $('e-name').textContent = 'Please enter your name.'; valid = false; }
    if (!EMAIL_RE.test(email)) { $('e-email').textContent = 'Enter a valid email address.'; valid = false; }
    if (!gender) { $('e-gender').textContent = 'Please select your gender.'; valid = false; }
    if (pw.length < 8) { $('e-pw').textContent = 'Use at least 8 characters.'; valid = false; }
    if (pw !== pw2) { $('e-pw2').textContent = 'Passwords don’t match.'; valid = false; }
    if (!valid) return;

    var btn = $('create-btn');
    btn.disabled = true; btn.textContent = 'Creating…';
    try {
      var key = keyOf(email);
      var passwordHash = await hashPassword(email, pw);

      if (window.AthletIQ_API) {
        await window.AthletIQ_API.register({
          name: name,
          email: email,
          role: $('role').value,
          gender: gender,
          password: pw,
          location: 'India'
        });
      }

      await store.set(key, {
        name: name,
        role: $('role').value,
        gender: gender,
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
      showMsg($('create-msg'), 'ok', 'Account created! Welcome, ' + name.split(' ')[0] + '! Redirecting to sign in…');
      $('name').value = $('email').value = $('pw').value = $('pw2').value = '';
      setTimeout(function () {
        window.location.href = 'signin.html';
      }, 1500);
    } catch (e) {
      showMsg($('create-msg'), 'bad', (e && e.message) ? e.message : 'Couldn’t save the account. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Create account';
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
