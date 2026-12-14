(function () {
  var $ = function (id) { return document.getElementById(id); };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var link = $('forgot-link');
  if (!link || !$('panel-forgot')) return;

  var resetEmail = '';
  var timer = null;

  function showMsg(el, kind, text) {
    el.className = 'msg ' + kind;
    el.textContent = text;
    el.hidden = false;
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

  function showStep(n) {
    $('forgot-step1').hidden = n !== 1;
    $('forgot-step2').hidden = n !== 2;
  }

  function openForgot() {
    $('panel-signin').hidden = true;
    $('panel-forgot').hidden = false;
    $('fp-email').value = $('si-email') ? $('si-email').value : '';
    $('fp-msg').hidden = true;
    $('fp-msg2').hidden = true;
    ['e-fp-email', 'e-fp-code', 'e-fp-pw', 'e-fp-pw2'].forEach(function (i) { $(i).textContent = ''; });
    showStep(1);
    $('fp-email').focus();
  }

  function closeForgot(prefillEmail) {
    clearInterval(timer);
    $('panel-forgot').hidden = true;
    $('panel-signin').hidden = false;
    if (prefillEmail && $('si-email')) $('si-email').value = prefillEmail;
  }

  function startCountdown(seconds) {
    var btn = $('fp-resend');
    clearInterval(timer);
    var left = seconds;
    btn.disabled = true;
    btn.textContent = 'Resend code in ' + left + 's';
    timer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(timer);
        btn.disabled = false;
        btn.textContent = 'Resend code';
      } else {
        btn.textContent = 'Resend code in ' + left + 's';
      }
    }, 1000);
  }

  link.addEventListener('click', function (e) { e.preventDefault(); openForgot(); });
  $('fp-back').addEventListener('click', function (e) { e.preventDefault(); closeForgot(); });
  $('fp-back2').addEventListener('click', function (e) { e.preventDefault(); closeForgot(); });

  /* Step 1: send the code */
  $('fp-send').onclick = async function () {
    $('e-fp-email').textContent = '';
    $('fp-msg').hidden = true;
    var email = $('fp-email').value.trim();
    if (!EMAIL_RE.test(email)) { $('e-fp-email').textContent = 'Enter a valid email address.'; return; }

    var btn = $('fp-send');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      var data = await postJson('/api/auth/forgot-password', { email: email });
      resetEmail = email;
      $('fp-info').textContent = 'If an account exists for ' + email + ', we sent a 6-digit code to it. It expires in ' + (data.expiresInMinutes || 10) + ' minutes. Check your spam folder too.';
      $('fp-code').value = $('fp-pw').value = $('fp-pw2').value = '';
      $('fp-msg2').hidden = true;
      showStep(2);
      startCountdown(data.resendAfterSeconds || 60);
      $('fp-code').focus();
    } catch (e) {
      showMsg($('fp-msg'), 'bad', e.message || 'Couldn’t send the code. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Send reset code';
  };
  $('fp-email').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('fp-send').click(); });

  /* Step 2: code + new password */
  $('fp-code').addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 6);
  });

  $('fp-reset').onclick = async function () {
    ['e-fp-code', 'e-fp-pw', 'e-fp-pw2'].forEach(function (i) { $(i).textContent = ''; });
    $('fp-msg2').hidden = true;

    var code = $('fp-code').value.trim();
    var pw = $('fp-pw').value;
    var pw2 = $('fp-pw2').value;
    var valid = true;
    if (!/^\d{6}$/.test(code)) { $('e-fp-code').textContent = 'Enter the 6-digit code from your email.'; valid = false; }
    if (pw.length < 8) { $('e-fp-pw').textContent = 'Use at least 8 characters.'; valid = false; }
    if (pw !== pw2) { $('e-fp-pw2').textContent = 'Passwords don’t match.'; valid = false; }
    if (!valid) return;

    var btn = $('fp-reset');
    btn.disabled = true; btn.textContent = 'Updating…';
    try {
      await postJson('/api/auth/reset-password', { email: resetEmail, code: code, newPassword: pw });
      showMsg($('fp-msg2'), 'ok', 'Password updated. Taking you back to sign in…');
      clearInterval(timer);
      setTimeout(function () {
        closeForgot(resetEmail);
        if ($('si-pw')) { $('si-pw').value = ''; $('si-pw').focus(); }
      }, 1500);
      return;
    } catch (e) {
      showMsg($('fp-msg2'), 'bad', e.message || 'Couldn’t reset the password. Please try again.');
    }
    btn.disabled = false; btn.textContent = 'Reset password';
  };

  $('fp-resend').onclick = async function () {
    $('fp-msg2').hidden = true;
    var btn = $('fp-resend');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      var data = await postJson('/api/auth/forgot-password', { email: resetEmail });
      showMsg($('fp-msg2'), 'info', 'A new code is on its way.');
      startCountdown(data.resendAfterSeconds || 60);
    } catch (e) {
      showMsg($('fp-msg2'), 'bad', e.message || 'Couldn’t resend the code.');
      btn.disabled = false; btn.textContent = 'Resend code';
    }
  };
})();