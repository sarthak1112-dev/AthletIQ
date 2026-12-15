import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDGdErgHZSlDW6KvuHwg3dzIhJfFj0R9vg",
  authDomain: "athletiq-2026.firebaseapp.com",
  projectId: "athletiq-2026",
  storageBucket: "athletiq-2026.firebasestorage.app",
  messagingSenderId: "696391906598",
  appId: "1:696391906598:web:0cbd5b7d3176e0ee27bde7",
  measurementId: "G-V6L1QBD38M"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

function $(id) { return document.getElementById(id); }
function showMsg(el, kind, text) {
  if (!el) return;
  el.className = 'msg ' + kind;
  el.textContent = text;
  el.hidden = false;
}

const googleBtn = $('googleBtn');
if (googleBtn) {
  googleBtn.onclick = async function () {
    const msgEl = $('google-msg') || $('signin-msg');
    if (msgEl) msgEl.hidden = true;

    // Check if on create_acc.html (signup page) where role & gender are required
    let role = 'player';
    let gender = '';
    const roleSelect = $('role');
    const genderSelect = $('gender');

    if (roleSelect && genderSelect) {
      role = roleSelect.value || 'player';
      gender = genderSelect.value;
      if (!gender) {
        showMsg(msgEl, 'bad', 'Please select your gender before signing up with Google.');
        genderSelect.focus();
        return;
      }
    }

    googleBtn.disabled = true;
    const originalText = googleBtn.innerHTML;
    googleBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Signing in with Google...</span>';

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      const idToken = await user.getIdToken();

      // Send token and metadata to backend
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken,
          role,
          gender
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Google authentication failed on server.');
      }

      // Save session and user details to localStorage
      localStorage.setItem('athletiq:session', data.user.email);
      localStorage.setItem('athletiq:' + data.user.email.toLowerCase(), JSON.stringify(data.user));

      window.location.href = 'home.html';
    } catch (err) {
      console.error(err);
      showMsg(msgEl, 'bad', err.message || 'Google sign-in failed. Please try again.');
      googleBtn.disabled = false;
      googleBtn.innerHTML = originalText;
    }
  };
}
