/**
 * AthletIQ Full-Stack Backend Server
 * Built with native Node.js (node:http & node:sqlite)
 * Only external dependency: firebase-admin (for Google sign-in token verification)
 */

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dns = require('node:dns').promises;
const { DatabaseSync } = require('node:sqlite');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

// --- Firebase Admin SDK (used to verify Google sign-in tokens) ---
let firebaseReady = false;
const serviceAccountPath = fs.existsSync('/etc/secrets/serviceAccountKey.json')
  ? '/etc/secrets/serviceAccountKey.json'
  : path.join(__dirname, 'serviceAccountKey.json');
if (fs.existsSync(serviceAccountPath)) {
  try {
    initializeApp({ credential: cert(require(serviceAccountPath)) });
    firebaseReady = true;
    console.log('🔥 Firebase Admin SDK initialized successfully.');
  } catch (err) {
    console.warn('⚠️ Failed to initialize Firebase Admin SDK:', err.message);
  }
} else {
  console.log('⚠️ serviceAccountKey.json not found. Google sign-in is disabled until it is added.');
}

// --- Email sender (Brevo) ---
const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
const BREVO_SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || '';
if (BREVO_API_KEY && BREVO_SENDER_EMAIL) {
  console.log('📧 Brevo email sender configured.');
} else {
  console.log('⚠️ BREVO_API_KEY or BREVO_SENDER_EMAIL not set. Verification emails are disabled.');
}

async function sendMail({ to, subject, text, html }) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      sender: { name: 'AthletIQ', email: BREVO_SENDER_EMAIL },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html
    })
  });
  if (!r.ok) {
    throw new Error(`Brevo ${r.status}: ${await r.text()}`);
  }
}

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'athletiq.db');

// --- Initialize SQLite Database ---
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    gender TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    phoneVerified INTEGER DEFAULT 0,
    emailVerified INTEGER DEFAULT 0,
    authProvider TEXT DEFAULT 'local',
    sport TEXT DEFAULT '',
    position TEXT DEFAULT '',
    height TEXT DEFAULT '',
    weight TEXT DEFAULT '',
    dominant TEXT DEFAULT '',
    location TEXT DEFAULT 'India',
    team TEXT DEFAULT '',
    experience TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    passwordHash TEXT,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target TEXT NOT NULL,
    channel TEXT NOT NULL,
    code TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    verified INTEGER DEFAULT 0,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pending_signups (
    email TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    gender TEXT DEFAULT '',
    age INTEGER,
    phone TEXT DEFAULT '',
    location TEXT DEFAULT 'India',
    passwordHash TEXT NOT NULL,
    codeHash TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    attempts INTEGER DEFAULT 0,
    sendCount INTEGER DEFAULT 1,
    windowStart TEXT NOT NULL,
    lastSentAt TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    email TEXT PRIMARY KEY,
    codeHash TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    attempts INTEGER DEFAULT 0,
    sendCount INTEGER DEFAULT 1,
    windowStart TEXT NOT NULL,
    lastSentAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    sport TEXT NOT NULL,
    eventType TEXT NOT NULL,
    location TEXT NOT NULL,
    eventDate TEXT NOT NULL,
    organizerEmail TEXT NOT NULL,
    organizerName TEXT NOT NULL,
    description TEXT DEFAULT '',
    maxParticipants INTEGER DEFAULT 0,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER NOT NULL,
    userEmail TEXT NOT NULL,
    userName TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    UNIQUE(eventId, userEmail)
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    author TEXT NOT NULL,
    role TEXT NOT NULL,
    sport TEXT DEFAULT '',
    text TEXT NOT NULL,
    mediaType TEXT DEFAULT '',
    mediaData TEXT DEFAULT '',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    fromEmail TEXT NOT NULL,
    toEmail TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    toEmail TEXT NOT NULL,
    fromEmail TEXT NOT NULL,
    type TEXT NOT NULL,
    isRead INTEGER DEFAULT 0,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    fromEmail TEXT NOT NULL,
    toEmail TEXT NOT NULL,
    text TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );
`);

console.log('✓ SQLite database initialized at:', DB_PATH);

// Ensure new columns exist on older athletiq.db files
const existingCols = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
[
  ['gender', "TEXT DEFAULT ''"],
  ['phone', "TEXT DEFAULT ''"],
  ['phoneVerified', 'INTEGER DEFAULT 0'],
  ['emailVerified', 'INTEGER DEFAULT 0'],
  ['authProvider', "TEXT DEFAULT 'local'"],
  ['position', "TEXT DEFAULT ''"],
  ['height', "TEXT DEFAULT ''"],
  ['weight', "TEXT DEFAULT ''"],
  ['dominant', "TEXT DEFAULT ''"],
  ['age', 'INTEGER']
].forEach(([col, def]) => {
  if (!existingCols.has(col)) {
    db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
  }
});

const pendingCols = new Set(db.prepare('PRAGMA table_info(pending_signups)').all().map(c => c.name));
if (!pendingCols.has('age')) {
  db.exec('ALTER TABLE pending_signups ADD COLUMN age INTEGER');
}

// --- Helpers ---
function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  if (digits.length === 10) return '+91' + digits;
  return '+' + digits;
}

async function hasValidEmailMx(email) {
  const parts = String(email || '').split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1].toLowerCase();
  try {
    const records = await dns.resolveMx(domain);
    return Array.isArray(records) && records.length > 0;
  } catch {
    // Fallback: if offline/no DNS, allow standard format rather than blocking
    return true;
  }
}

function fetchHttpsJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

function hashPassword(email, password) {
  const text = email.trim().toLowerCase() + ':' + password;
  return crypto.createHash('sha256').update(text).digest('hex');
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 50 * 1024 * 1024) { // 50MB max limit
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

// --- Signup verification code settings ---
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Age must be a whole number between 5 and 100 (returns null if invalid)
function parseAge(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 5 && n <= 100 ? n : null;
}

const OTP_TTL_MIN = 10;          // code valid for 10 minutes
const OTP_MAX_ATTEMPTS = 5;      // wrong guesses allowed per code
const OTP_RESEND_SECONDS = 60;   // wait between codes for the same email
const OTP_MAX_SENDS_PER_HOUR = 5;
const IP_MAX_SENDS_PER_HOUR = 15;
const ipHits = new Map();

function hashCode(email, code) {
  return crypto.createHash('sha256').update(email + ':' + code).digest('hex');
}

function ipLimited(ip) {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter(t => now - t < 3600000);
  if (hits.length >= IP_MAX_SENDS_PER_HOUR) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  return false;
}

// Remove old unfinished signups once an hour
setInterval(() => {
  const nowIso = new Date().toISOString();
  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  db.prepare('DELETE FROM pending_signups WHERE expiresAt < ? AND windowStart < ?').run(nowIso, hourAgo);
  db.prepare('DELETE FROM password_resets WHERE expiresAt < ? AND windowStart < ?').run(nowIso, hourAgo);
}, 3600000).unref();

// --- Outside fixtures (TheSportsDB free key: 30 requests/minute, max 3 events per request) ---
const TSDB_BASE = 'https://www.thesportsdb.com/api/v1/json/123';
const EXT_DAYS = 7;                         // look this many days ahead
const EXT_TTL_MS = 60 * 60 * 1000;          // reuse results for 1 hour
const EXT_MAX_CALLS_PER_MIN = 25;           // stay under the free limit of 30
const EXT_DEFAULT_SPORTS = ['Cricket', 'Soccer', 'Basketball', 'Tennis', 'Motorsport'];
const SPORT_ALIASES = {
  football: 'Soccer', soccer: 'Soccer',
  'american football': 'American Football', nfl: 'American Football',
  hockey: 'Ice Hockey', 'ice hockey': 'Ice Hockey', 'field hockey': 'Field Hockey',
  f1: 'Motorsport', 'formula 1': 'Motorsport', 'formula one': 'Motorsport', racing: 'Motorsport', motorsport: 'Motorsport',
  mma: 'Fighting', ufc: 'Fighting', boxing: 'Fighting', fighting: 'Fighting', wrestling: 'Fighting',
  esports: 'Esports', 'e-sports': 'Esports', gaming: 'Esports'
};
const extCache = new Map();   // sport -> { at, events }
const extCalls = [];          // timestamps of recent API calls
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function extBudgetTake(n) {
  const now = Date.now();
  while (extCalls.length && now - extCalls[0] > 60000) extCalls.shift();
  if (extCalls.length + n > EXT_MAX_CALLS_PER_MIN) return false;
  for (let i = 0; i < n; i++) extCalls.push(now);
  return true;
}

function resolveSport(text) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}][\p{L}\s-]{1,39}$/u.test(t)) return null;
  const key = t.toLowerCase();
  if (SPORT_ALIASES[key]) return SPORT_ALIASES[key];
  return t.replace(/\b\p{L}/gu, c => c.toUpperCase());
}

function normalizeExtEvent(e, sport) {
  if (!e || !e.idEvent) return null;
  let stamp = e.strTimestamp || '';
  if (stamp && !/[zZ]|[+-]\d\d:?\d\d$/.test(stamp)) stamp += 'Z';
  if (!stamp && e.dateEvent) stamp = e.dateEvent + 'T00:00:00Z';
  const ms = Date.parse(stamp);
  if (!Number.isFinite(ms)) return null;
  const title = e.strEvent || [e.strHomeTeam, e.strAwayTeam].filter(Boolean).join(' vs ');
  if (!title) return null;
  return {
    id: 'ext-' + e.idEvent,
    external: true,
    title,
    sport: e.strSport || sport,
    league: e.strLeague || '',
    country: e.strCountry || '',
    city: e.strCity || '',
    startsAt: new Date(ms).toISOString()
  };
}

// Returns an array of events, or null if we are temporarily out of free requests.
async function loadExternalSport(sport) {
  const key = sport.toLowerCase();
  const hit = extCache.get(key);
  if (hit && Date.now() - hit.at < EXT_TTL_MS) return hit.events;
  if (!extBudgetTake(EXT_DAYS)) return hit ? hit.events : null;

  const days = Array.from({ length: EXT_DAYS }, (_, i) =>
    new Date(Date.now() + i * 86400000).toISOString().slice(0, 10));

  const results = await Promise.all(days.map(async (d) => {
    try {
      const r = await fetch(`${TSDB_BASE}/eventsday.php?d=${d}&s=${encodeURIComponent(sport)}`, {
        signal: AbortSignal.timeout(8000),
        headers: { Accept: 'application/json' }
      });
      if (!r.ok) return null;
      const j = await r.json();
      return Array.isArray(j.events) ? j.events : [];
    } catch {
      return null;
    }
  }));

  // Every request failed: don't cache the failure
  if (results.every(r => r === null)) return hit ? hit.events : [];

  const seen = new Set();
  const cutoff = Date.now() - 3 * 3600000;   // hide matches that started over 3 hours ago
  const events = [];
  results.forEach(list => (list || []).forEach(raw => {
    const ev = normalizeExtEvent(raw, sport);
    if (!ev || seen.has(ev.id) || Date.parse(ev.startsAt) < cutoff) return;
    seen.add(ev.id);
    events.push(ev);
  }));
  events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  if (extCache.size >= 200) extCache.delete(extCache.keys().next().value);
  extCache.set(key, { at: Date.now(), events });
  return events;
}

// --- MIME Types for Static Files ---
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Files that must never be served to the browser (keys, database, server code)
const BLOCKED_EXTENSIONS = ['.json', '.db', '.sqlite', '.env'];

// --- HTTP Server ---
const server = http.createServer(async (req, res) => {
  // CORS Pre-flight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // ========================================================
  // REST API ENDPOINTS
  // ========================================================

  // --- Real Community Stats ---
  if (req.method === 'GET' && pathname === '/api/stats') {
    const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
    const players = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'player'").get().c;
    const coaches = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'coach'").get().c;
    const agencies = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'agency'").get().c;
    const connections = db.prepare("SELECT COUNT(*) as c FROM connections WHERE status = 'accepted'").get().c;
    const posts = db.prepare('SELECT COUNT(*) as c FROM posts').get().c;
    const events = db.prepare('SELECT COUNT(*) as c FROM events').get().c;
    return sendJson(res, 200, {
      totalUsers,
      players,
      coaches,
      agencies,
      connections,
      posts,
      events,
      agencyMilestone: 50
    });
  }

  // --- Auth: Send signup verification code ---
  if (req.method === 'POST' && pathname === '/api/auth/send-code') {
    try {
      const ip = req.socket.remoteAddress || 'unknown';
      if (ipLimited(ip)) {
        return sendJson(res, 429, { error: 'Too many requests. Please try again later.' });
      }

      const { name, email, role, gender, age, phone, password, location } = await parseJsonBody(req);
      if (!name || !email || !password) {
        return sendJson(res, 400, { error: 'Name, email, and password are required.' });
      }
      const cleanAge = parseAge(age);
      if (cleanAge === null) {
        return sendJson(res, 400, { error: 'Enter a valid age (5 to 100).' });
      }
      if (String(password).length < 8) {
        return sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
      }
      const cleanEmail = String(email).trim().toLowerCase();
      if (!EMAIL_RE.test(cleanEmail)) {
        return sendJson(res, 400, { error: 'Enter a valid email address.' });
      }
      if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) {
        return sendJson(res, 503, { error: 'Email verification is not set up on the server yet.' });
      }
      if (!(await hasValidEmailMx(cleanEmail))) {
        return sendJson(res, 400, { error: 'Email domain cannot receive mail. Please enter a real email address.' });
      }
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) {
        return sendJson(res, 400, { error: 'An account with this email already exists.' });
      }

      const now = Date.now();
      const pending = db.prepare('SELECT * FROM pending_signups WHERE email = ?').get(cleanEmail);
      let sendCount = 1;
      let windowStart = new Date(now).toISOString();
      if (pending) {
        const secondsSince = (now - Date.parse(pending.lastSentAt)) / 1000;
        if (secondsSince < OTP_RESEND_SECONDS) {
          return sendJson(res, 429, { error: `Please wait ${Math.ceil(OTP_RESEND_SECONDS - secondsSince)} seconds before requesting another code.` });
        }
        if (now - Date.parse(pending.windowStart) < 3600000) {
          if (pending.sendCount >= OTP_MAX_SENDS_PER_HOUR) {
            return sendJson(res, 429, { error: 'Too many codes requested for this email. Please try again in an hour.' });
          }
          sendCount = pending.sendCount + 1;
          windowStart = pending.windowStart;
        }
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const nowIso = new Date(now).toISOString();
      const expiresAt = new Date(now + OTP_TTL_MIN * 60 * 1000).toISOString();
      const cleanRole = ['player', 'coach', 'agency'].includes(role) ? role : 'player';

      db.prepare(`
        INSERT OR REPLACE INTO pending_signups
          (email, name, role, gender, age, phone, location, passwordHash, codeHash, expiresAt, attempts, sendCount, windowStart, lastSentAt, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
      `).run(
        cleanEmail,
        String(name).trim(),
        cleanRole,
        String(gender || '').trim(),
        cleanAge,
        normalizePhone(phone),
        (String(location || '').trim() || 'India'),
        hashPassword(cleanEmail, password),
        hashCode(cleanEmail, code),
        expiresAt,
        sendCount,
        windowStart,
        nowIso,
        nowIso
      );

      try {
        await sendMail({
       
          to: cleanEmail,
          subject: 'Your AthletIQ verification code',
          text: `Your AthletIQ verification code is ${code}\n\nIt expires in ${OTP_TTL_MIN} minutes. If you didn't try to create an account, you can ignore this email.`,
          html: `<p>Your AthletIQ verification code is:</p><p style="font-size:28px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in ${OTP_TTL_MIN} minutes. If you didn't try to create an account, you can ignore this email.</p>`
        });
      } catch (mailErr) {
        console.error('Failed to send verification email:', mailErr.message);
        db.prepare('DELETE FROM pending_signups WHERE email = ?').run(cleanEmail);
        return sendJson(res, 502, { error: 'Could not send the verification email. Check the address and try again.' });
      }

      return sendJson(res, 200, {
        success: true,
        expiresInMinutes: OTP_TTL_MIN,
        resendAfterSeconds: OTP_RESEND_SECONDS
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Register (account is created ONLY after the emailed code is correct) ---
  if (req.method === 'POST' && pathname === '/api/auth/register') {
    try {
      const { email, code } = await parseJsonBody(req);
      if (!email || !code) {
        return sendJson(res, 400, { error: 'Email and verification code are required.' });
      }
      const cleanEmail = String(email).trim().toLowerCase();

      if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) {
        return sendJson(res, 400, { error: 'An account with this email already exists.' });
      }

      const pending = db.prepare('SELECT * FROM pending_signups WHERE email = ?').get(cleanEmail);
      if (!pending) {
        return sendJson(res, 400, { error: 'No verification code found for this email. Please request a new code.' });
      }
      if (pending.expiresAt < new Date().toISOString()) {
        db.prepare('DELETE FROM pending_signups WHERE email = ?').run(cleanEmail);
        return sendJson(res, 400, { error: 'This code has expired. Please request a new one.' });
      }
      if (pending.attempts >= OTP_MAX_ATTEMPTS) {
        db.prepare('DELETE FROM pending_signups WHERE email = ?').run(cleanEmail);
        return sendJson(res, 429, { error: 'Too many wrong attempts. Please request a new code.' });
      }

      const given = Buffer.from(hashCode(cleanEmail, String(code).trim()), 'hex');
      const stored = Buffer.from(pending.codeHash, 'hex');
      if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) {
        const attempts = pending.attempts + 1;
        if (attempts >= OTP_MAX_ATTEMPTS) {
          db.prepare('DELETE FROM pending_signups WHERE email = ?').run(cleanEmail);
          return sendJson(res, 429, { error: 'Too many wrong attempts. Please request a new code.' });
        }
        db.prepare('UPDATE pending_signups SET attempts = ? WHERE email = ?').run(attempts, cleanEmail);
        const left = OTP_MAX_ATTEMPTS - attempts;
        return sendJson(res, 400, { error: `Incorrect code. ${left} ${left === 1 ? 'attempt' : 'attempts'} left.` });
      }

      // Code is correct: the email is real and owned by this person. Create the account now.
      const createdAt = new Date().toISOString();
      db.prepare(`
        INSERT INTO users (email, name, role, gender, age, phone, phoneVerified, emailVerified, authProvider, location, passwordHash, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, 0, 1, 'local', ?, ?, ?)
      `).run(cleanEmail, pending.name, pending.role, pending.gender, pending.age, pending.phone, pending.location, pending.passwordHash, createdAt);
      db.prepare('DELETE FROM pending_signups WHERE email = ?').run(cleanEmail);

      return sendJson(res, 201, {
        success: true,
        user: {
          email: cleanEmail,
          name: pending.name,
          role: pending.role,
          gender: pending.gender,
          age: pending.age,
          phone: pending.phone,
          phoneVerified: 0,
          emailVerified: 1,
          location: pending.location,
          createdAt
        }
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Forgot password (emails a reset code) ---
  if (req.method === 'POST' && pathname === '/api/auth/forgot-password') {
    try {
      const ip = req.socket.remoteAddress || 'unknown';
      if (ipLimited(ip)) {
        return sendJson(res, 429, { error: 'Too many requests. Please try again later.' });
      }

      const { email } = await parseJsonBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(cleanEmail)) {
        return sendJson(res, 400, { error: 'Enter a valid email address.' });
      }
      if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) {
        return sendJson(res, 503, { error: 'Email sending is not set up on the server yet.' });
      }

      const generic = { success: true, expiresInMinutes: OTP_TTL_MIN, resendAfterSeconds: OTP_RESEND_SECONDS };

      // Same answer whether or not the account exists
      const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (!user) {
        return sendJson(res, 200, generic);
      }

      const now = Date.now();
      const existing = db.prepare('SELECT * FROM password_resets WHERE email = ?').get(cleanEmail);
      let sendCount = 1;
      let windowStart = new Date(now).toISOString();
      if (existing) {
        const secondsSince = (now - Date.parse(existing.lastSentAt)) / 1000;
        if (secondsSince < OTP_RESEND_SECONDS) {
          return sendJson(res, 429, { error: `Please wait ${Math.ceil(OTP_RESEND_SECONDS - secondsSince)} seconds before requesting another code.` });
        }
        if (now - Date.parse(existing.windowStart) < 3600000) {
          if (existing.sendCount >= OTP_MAX_SENDS_PER_HOUR) {
            return sendJson(res, 429, { error: 'Too many codes requested for this email. Please try again in an hour.' });
          }
          sendCount = existing.sendCount + 1;
          windowStart = existing.windowStart;
        }
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const nowIso = new Date(now).toISOString();
      const expiresAt = new Date(now + OTP_TTL_MIN * 60 * 1000).toISOString();

      db.prepare(`
        INSERT OR REPLACE INTO password_resets (email, codeHash, expiresAt, attempts, sendCount, windowStart, lastSentAt)
        VALUES (?, ?, ?, 0, ?, ?, ?)
      `).run(cleanEmail, hashCode(cleanEmail, code), expiresAt, sendCount, windowStart, nowIso);

      try {
        await sendMail({
        
          to: cleanEmail,
          subject: 'Your AthletIQ password reset code',
          text: `Your AthletIQ password reset code is ${code}\n\nIt expires in ${OTP_TTL_MIN} minutes. If you didn't ask to reset your password, you can ignore this email and your password will stay the same.`,
          html: `<p>Your AthletIQ password reset code is:</p><p style="font-size:28px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in ${OTP_TTL_MIN} minutes. If you didn't ask to reset your password, you can ignore this email and your password will stay the same.</p>`
        });
      } catch (mailErr) {
        console.error('Failed to send reset email:', mailErr.message);
        db.prepare('DELETE FROM password_resets WHERE email = ?').run(cleanEmail);
        return sendJson(res, 502, { error: 'Could not send the email. Please try again.' });
      }

      return sendJson(res, 200, generic);
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Reset password (needs the emailed code) ---
  if (req.method === 'POST' && pathname === '/api/auth/reset-password') {
    try {
      const { email, code, newPassword } = await parseJsonBody(req);
      if (!email || !code || !newPassword) {
        return sendJson(res, 400, { error: 'Email, code and new password are required.' });
      }
      if (String(newPassword).length < 8) {
        return sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
      }
      const cleanEmail = String(email).trim().toLowerCase();

      const reset = db.prepare('SELECT * FROM password_resets WHERE email = ?').get(cleanEmail);
      if (!reset) {
        return sendJson(res, 400, { error: 'No reset code found for this email. Please request a new code.' });
      }
      if (reset.expiresAt < new Date().toISOString()) {
        db.prepare('DELETE FROM password_resets WHERE email = ?').run(cleanEmail);
        return sendJson(res, 400, { error: 'This code has expired. Please request a new one.' });
      }
      if (reset.attempts >= OTP_MAX_ATTEMPTS) {
        db.prepare('DELETE FROM password_resets WHERE email = ?').run(cleanEmail);
        return sendJson(res, 429, { error: 'Too many wrong attempts. Please request a new code.' });
      }

      const given = Buffer.from(hashCode(cleanEmail, String(code).trim()), 'hex');
      const stored = Buffer.from(reset.codeHash, 'hex');
      if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) {
        const attempts = reset.attempts + 1;
        if (attempts >= OTP_MAX_ATTEMPTS) {
          db.prepare('DELETE FROM password_resets WHERE email = ?').run(cleanEmail);
          return sendJson(res, 429, { error: 'Too many wrong attempts. Please request a new code.' });
        }
        db.prepare('UPDATE password_resets SET attempts = ? WHERE email = ?').run(attempts, cleanEmail);
        const left = OTP_MAX_ATTEMPTS - attempts;
        return sendJson(res, 400, { error: `Incorrect code. ${left} ${left === 1 ? 'attempt' : 'attempts'} left.` });
      }

      // Code is correct: the person owns this mailbox. Set the new password.
      const result = db.prepare('UPDATE users SET passwordHash = ?, emailVerified = 1 WHERE email = ?')
        .run(hashPassword(cleanEmail, newPassword), cleanEmail);
      db.prepare('DELETE FROM password_resets WHERE email = ?').run(cleanEmail);
      if (!result.changes) {
        return sendJson(res, 404, { error: 'Account not found.' });
      }

      return sendJson(res, 200, { success: true, message: 'Password updated. You can sign in now.' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Google Sign-In ---
  if (req.method === 'POST' && pathname === '/api/auth/google') {
    try {
      const { idToken, role, gender, age, page } = await parseJsonBody(req);
      if (!idToken) {
        return sendJson(res, 400, { error: 'Firebase ID token is required.' });
      }

      // Tokens are ALWAYS verified cryptographically. No unverified fallback.
      if (!firebaseReady) {
        return sendJson(res, 503, { error: 'Google sign-in is not set up on the server yet.' });
      }

      let decodedToken;
      try {
        decodedToken = await getAuth().verifyIdToken(idToken);
      } catch (verifyErr) {
        console.warn('Google token verification failed:', verifyErr.message);
        return sendJson(res, 401, { error: 'Invalid Google ID token.' });
      }

      if (!decodedToken.email) {
        return sendJson(res, 400, { error: 'Google account does not have an email address.' });
      }

      if (!decodedToken.email_verified) {
        return sendJson(res, 403, { error: 'Google email address is not verified.' });
      }

      const cleanEmail = decodedToken.email.trim().toLowerCase();
      const name = decodedToken.name || cleanEmail.split('@')[0];
      const cleanGender = (gender || '').trim();

      let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

      if (user) {
        // User exists: Google has proven the email is real, so mark it verified and log them in
        db.prepare('UPDATE users SET emailVerified = 1 WHERE email = ?').run(cleanEmail);
        user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      } else {
        // No account yet. The sign-in page must not silently create accounts.
        if (page === 'signin') {
          return sendJson(res, 404, { error: 'No account found for this Google email. Please create an account first.' });
        }
        if (!cleanGender) {
          return sendJson(res, 400, { error: 'Gender is required for new Google sign-up accounts.' });
        }
        const cleanAge = parseAge(age);
        if (cleanAge === null) {
          return sendJson(res, 400, { error: 'Enter a valid age (5 to 100) for new Google sign-up accounts.' });
        }
        const cleanRole = ['player', 'coach', 'agency'].includes(role) ? role : 'player';
        const createdAt = new Date().toISOString();
        db.prepare(`
          INSERT INTO users (email, name, role, gender, age, emailVerified, authProvider, location, passwordHash, createdAt)
          VALUES (?, ?, ?, ?, ?, 1, 'google', 'India', '', ?)
        `).run(cleanEmail, name, cleanRole, cleanGender, cleanAge, createdAt);

        user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      }

      const { passwordHash, ...safeUser } = user;
      return sendJson(res, 200, { success: true, user: safeUser });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Login ---
  if (req.method === 'POST' && pathname === '/api/auth/login') {
    try {
      const { email, password } = await parseJsonBody(req);
      if (!email || !password) {
        return sendJson(res, 400, { error: 'Email and password are required.' });
      }
      const cleanEmail = email.trim().toLowerCase();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user) {
        return sendJson(res, 401, { error: 'Incorrect credentials' });
      }

      // Check if user is Google-only account
      if (user.authProvider === 'google' && !user.passwordHash) {
        return sendJson(res, 401, { error: 'This account uses Google Sign-In. Please click "Continue with Google".' });
      }

      const hash = hashPassword(cleanEmail, password);
      if (user.passwordHash !== hash) {
        return sendJson(res, 401, { error: 'Incorrect credentials' });
      }

      const { passwordHash, ...safeUser } = user;
      return sendJson(res, 200, { success: true, user: safeUser });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Auth: Get Profile /api/users/profile?email=... ---
  if (req.method === 'GET' && pathname === '/api/users/profile') {
    const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();
    if (!email) return sendJson(res, 400, { error: 'Email parameter required.' });

    const user = db.prepare('SELECT id, email, name, role, gender, age, phone, phoneVerified, emailVerified, sport, position, height, weight, dominant, location, team, experience, bio, createdAt FROM users WHERE email = ?').get(email);
    if (!user) return sendJson(res, 404, { error: 'User not found.' });

    return sendJson(res, 200, user);
  }

  // --- Update Profile ---
  if (req.method === 'PUT' && pathname === '/api/users/profile') {
    try {
      const data = await parseJsonBody(req);
      const email = (data.email || '').trim().toLowerCase();
      if (!email) return sendJson(res, 400, { error: 'Email is required.' });

      let ageVal = null;
      if (data.age !== undefined && data.age !== null && data.age !== '') {
        ageVal = parseAge(data.age);
        if (ageVal === null) return sendJson(res, 400, { error: 'Enter a valid age (5 to 100).' });
      }

      db.prepare(`
        UPDATE users
        SET name = COALESCE(?, name),
            role = COALESCE(?, role),
            gender = COALESCE(?, gender),
            age = COALESCE(?, age),
            phone = COALESCE(?, phone),
            sport = COALESCE(?, sport),
            position = COALESCE(?, position),
            height = COALESCE(?, height),
            weight = COALESCE(?, weight),
            dominant = COALESCE(?, dominant),
            location = COALESCE(?, location),
            team = COALESCE(?, team),
            experience = COALESCE(?, experience),
            bio = COALESCE(?, bio)
        WHERE email = ?
      `).run(
        data.name ?? null,
        data.role ?? null,
        data.gender ?? null,
        ageVal,
        data.phone ? normalizePhone(data.phone) : null,
        data.sport ?? null,
        data.position ?? null,
        data.height ?? null,
        data.weight ?? null,
        data.dominant ?? null,
        data.location ?? null,
        data.team ?? null,
        data.experience ?? null,
        data.bio ?? null,
        email
      );

      const updated = db.prepare('SELECT id, email, name, role, gender, age, phone, phoneVerified, emailVerified, sport, position, height, weight, dominant, location, team, experience, bio, createdAt FROM users WHERE email = ?').get(email);
      return sendJson(res, 200, { success: true, user: updated });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Get All Users (For Connect Page) ---
  if (req.method === 'GET' && pathname === '/api/users') {
    const exclude = (parsedUrl.searchParams.get('exclude') || '').trim().toLowerCase();
    const query = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();

    let users = db.prepare('SELECT id, email, name, role, gender, phoneVerified, emailVerified, sport, position, location, team, experience, bio, createdAt FROM users').all();
    if (exclude) {
      users = users.filter(u => u.email !== exclude);
    }
    if (query) {
      users = users.filter(u => u.email.includes(query) || (u.name && u.name.toLowerCase().includes(query)));
    }
    return sendJson(res, 200, users);
  }

  // --- Posts: List ---
  if (req.method === 'GET' && pathname === '/api/posts') {
    const posts = db.prepare('SELECT * FROM posts ORDER BY id DESC').all();
    return sendJson(res, 200, posts);
  }

  // --- Posts: Create ---
  if (req.method === 'POST' && pathname === '/api/posts') {
    try {
      const data = await parseJsonBody(req);
      if (!data.text && !data.mediaData) {
        return sendJson(res, 400, { error: 'Post must contain text or media.' });
      }
      const createdAt = new Date().toISOString();
      const insert = db.prepare(`
        INSERT INTO posts (email, author, role, sport, text, mediaType, mediaData, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const result = insert.run(
        (data.email || '').trim().toLowerCase(),
        data.author || 'Athlete',
        data.role || 'player',
        data.sport || '',
        data.text || '',
        data.mediaType || '',
        data.mediaData || '',
        createdAt
      );

      return sendJson(res, 201, { success: true, id: Number(result.lastInsertRowid) });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Posts: Delete ---
  if (req.method === 'DELETE' && pathname.startsWith('/api/posts/')) {
    const id = parseInt(pathname.slice('/api/posts/'.length), 10);
    const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();

    if (!id) return sendJson(res, 400, { error: 'Invalid post id.' });
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
    if (!post) return sendJson(res, 404, { error: 'Post not found.' });

    if (email && post.email !== email) {
      return sendJson(res, 403, { error: 'Unauthorized to delete this post.' });
    }

    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    return sendJson(res, 200, { success: true });
  }

  // --- Connections: Status ---
  if (req.method === 'GET' && pathname === '/api/connections/status') {
    const me = (parsedUrl.searchParams.get('me') || '').trim().toLowerCase();
    const other = (parsedUrl.searchParams.get('other') || '').trim().toLowerCase();

    const conn = db.prepare(`
      SELECT * FROM connections
      WHERE (fromEmail = ? AND toEmail = ?) OR (fromEmail = ? AND toEmail = ?)
    `).get(me, other, other, me);

    if (!conn) return sendJson(res, 200, { status: 'none' });
    if (conn.status === 'accepted') return sendJson(res, 200, { status: 'connected' });
    return sendJson(res, 200, { status: conn.fromEmail === me ? 'sent' : 'received' });
  }

  // --- Connections: Send Request ---
  if (req.method === 'POST' && pathname === '/api/connections/request') {
    try {
      const { fromEmail, toEmail } = await parseJsonBody(req);
      const me = fromEmail.trim().toLowerCase();
      const other = toEmail.trim().toLowerCase();

      const existing = db.prepare(`
        SELECT * FROM connections
        WHERE (fromEmail = ? AND toEmail = ?) OR (fromEmail = ? AND toEmail = ?)
      `).get(me, other, other, me);

      if (existing) return sendJson(res, 200, { message: 'Already requested or connected' });

      const id = Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      const createdAt = new Date().toISOString();

      db.prepare(`
        INSERT INTO connections (id, fromEmail, toEmail, status, createdAt)
        VALUES (?, ?, ?, 'pending', ?)
      `).run(id, me, other, createdAt);

      // Create notification for other user
      const noteId = Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      db.prepare(`
        INSERT INTO notifications (id, toEmail, fromEmail, type, isRead, createdAt)
        VALUES (?, ?, ?, 'request', 0, ?)
      `).run(noteId, other, me, createdAt);

      return sendJson(res, 201, { success: true, status: 'sent' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Connections: Accept / Decline / Disconnect ---
  if (req.method === 'POST' && pathname === '/api/connections/respond') {
    try {
      const { me, other, action } = await parseJsonBody(req);
      const myEmail = me.trim().toLowerCase();
      const otherEmail = other.trim().toLowerCase();

      if (action === 'accept') {
        db.prepare(`
          UPDATE connections SET status = 'accepted'
          WHERE fromEmail = ? AND toEmail = ? AND status = 'pending'
        `).run(otherEmail, myEmail);

        // Add accepted notification
        const noteId = Date.now() + '-' + Math.random().toString(36).slice(2, 6);
        db.prepare(`
          INSERT INTO notifications (id, toEmail, fromEmail, type, isRead, createdAt)
          VALUES (?, ?, ?, 'accepted', 0, ?)
        `).run(noteId, otherEmail, myEmail, new Date().toISOString());

        return sendJson(res, 200, { success: true, status: 'connected' });
      }

      if (action === 'decline' || action === 'cancel' || action === 'disconnect') {
        db.prepare(`
          DELETE FROM connections
          WHERE (fromEmail = ? AND toEmail = ?) OR (fromEmail = ? AND toEmail = ?)
        `).run(myEmail, otherEmail, otherEmail, myEmail);

        return sendJson(res, 200, { success: true, status: 'none' });
      }

      return sendJson(res, 400, { error: 'Unknown action.' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Notifications ---
  if (req.method === 'GET' && pathname === '/api/notifications') {
    const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();
    const notes = db.prepare(`
      SELECT n.*, u.name as fromName
      FROM notifications n
      LEFT JOIN users u ON u.email = n.fromEmail
      WHERE n.toEmail = ?
      ORDER BY n.createdAt DESC
    `).all(email);

    return sendJson(res, 200, notes);
  }

  if (req.method === 'POST' && pathname === '/api/notifications/mark-read') {
    try {
      const { email } = await parseJsonBody(req);
      db.prepare('UPDATE notifications SET isRead = 1 WHERE toEmail = ?').run(email.trim().toLowerCase());
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Messages: History ---
  if (req.method === 'GET' && pathname === '/api/messages') {
    const me = (parsedUrl.searchParams.get('me') || '').trim().toLowerCase();
    const other = (parsedUrl.searchParams.get('other') || '').trim().toLowerCase();

    const messages = db.prepare(`
      SELECT * FROM messages
      WHERE (fromEmail = ? AND toEmail = ?) OR (fromEmail = ? AND toEmail = ?)
      ORDER BY createdAt ASC
    `).all(me, other, other, me);

    return sendJson(res, 200, messages);
  }

  // --- Messages: Send ---
  if (req.method === 'POST' && pathname === '/api/messages') {
    try {
      const { fromEmail, toEmail, text } = await parseJsonBody(req);
      if (!text || !fromEmail || !toEmail) {
        return sendJson(res, 400, { error: 'fromEmail, toEmail, and text are required.' });
      }

      const id = Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      const createdAt = new Date().toISOString();

      db.prepare(`
        INSERT INTO messages (id, fromEmail, toEmail, text, createdAt)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, fromEmail.trim().toLowerCase(), toEmail.trim().toLowerCase(), text.trim(), createdAt);

      return sendJson(res, 201, { success: true, id, createdAt });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Events: List ---
  if (req.method === 'GET' && pathname === '/api/events') {
    const sport = (parsedUrl.searchParams.get('sport') || '').trim();
    const eventType = (parsedUrl.searchParams.get('type') || '').trim();
    const userEmail = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();

    let events = db.prepare('SELECT * FROM events ORDER BY eventDate ASC, id DESC').all();
    if (sport && sport !== 'all') {
      events = events.filter(e => e.sport.toLowerCase() === sport.toLowerCase());
    }
    if (eventType && eventType !== 'all') {
      events = events.filter(e => e.eventType.toLowerCase() === eventType.toLowerCase());
    }

    const enriched = events.map(ev => {
      const regs = db.prepare('SELECT userEmail, userName FROM event_registrations WHERE eventId = ?').all(ev.id);
      return {
        ...ev,
        attendeeCount: regs.length,
        isRegistered: userEmail ? regs.some(r => r.userEmail === userEmail) : false
      };
    });
    return sendJson(res, 200, enriched);
  }

  // --- Events: Create ---
  if (req.method === 'POST' && pathname === '/api/events') {
    try {
      const data = await parseJsonBody(req);
      if (!data.title || !data.sport || !data.eventDate || !data.organizerEmail) {
        return sendJson(res, 400, { error: 'Title, sport, eventDate, and organizerEmail are required.' });
      }
      const createdAt = new Date().toISOString();
      const result = db.prepare(`
        INSERT INTO events (title, sport, eventType, location, eventDate, organizerEmail, organizerName, description, maxParticipants, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        data.title.trim(),
        data.sport.trim(),
        (data.eventType || 'Tournament').trim(),
        (data.location || 'India').trim(),
        data.eventDate.trim(),
        data.organizerEmail.trim().toLowerCase(),
        (data.organizerName || 'Organizer').trim(),
        (data.description || '').trim(),
        parseInt(data.maxParticipants, 10) || 0,
        createdAt
      );
      return sendJson(res, 201, { success: true, id: Number(result.lastInsertRowid) });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Events: Toggle Register / Join ---
  if (req.method === 'POST' && pathname.match(/^\/api\/events\/\d+\/register$/)) {
    try {
      const id = parseInt(pathname.split('/')[3], 10);
      const { userEmail, userName } = await parseJsonBody(req);
      if (!userEmail) return sendJson(res, 400, { error: 'userEmail is required.' });
      const cleanEmail = userEmail.trim().toLowerCase();

      const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
      if (!ev) return sendJson(res, 404, { error: 'Event not found.' });

      const existing = db.prepare('SELECT id FROM event_registrations WHERE eventId = ? AND userEmail = ?').get(id, cleanEmail);
      if (existing) {
        db.prepare('DELETE FROM event_registrations WHERE id = ?').run(existing.id);
        const count = db.prepare('SELECT COUNT(*) as c FROM event_registrations WHERE eventId = ?').get(id).c;
        return sendJson(res, 200, { success: true, registered: false, attendeeCount: count });
      }

      if (ev.maxParticipants > 0) {
        const count = db.prepare('SELECT COUNT(*) as c FROM event_registrations WHERE eventId = ?').get(id).c;
        if (count >= ev.maxParticipants) {
          return sendJson(res, 400, { error: 'This event has reached maximum capacity.' });
        }
      }

      db.prepare(`
        INSERT INTO event_registrations (eventId, userEmail, userName, createdAt)
        VALUES (?, ?, ?, ?)
      `).run(id, cleanEmail, (userName || 'Athlete').trim(), new Date().toISOString());

      const count = db.prepare('SELECT COUNT(*) as c FROM event_registrations WHERE eventId = ?').get(id).c;
      return sendJson(res, 200, { success: true, registered: true, attendeeCount: count });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // --- Events: Delete ---
  if (req.method === 'DELETE' && pathname.match(/^\/api\/events\/\d+$/)) {
    const id = parseInt(pathname.split('/')[3], 10);
    const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();
    const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!ev) return sendJson(res, 404, { error: 'Event not found.' });
    if (email && ev.organizerEmail !== email) {
      return sendJson(res, 403, { error: 'Unauthorized to delete this event.' });
    }
    db.prepare('DELETE FROM event_registrations WHERE eventId = ?').run(id);
    db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return sendJson(res, 200, { success: true });
  }
  function filterExternalEvents(events, { city, from, to }) {
  const fromMs = from ? Date.parse(from + 'T00:00:00+05:30') : NaN;
  const toMs = to ? Date.parse(to + 'T23:59:59+05:30') : NaN;
  const cityQ = String(city || '').trim().toLowerCase();
  return events.filter(ev => {
    const text = [ev.country, ev.city, ev.location, ev.league, ev.title].join(' ').toLowerCase();
    if (!/\bindia(n)?\b/.test(text)) return false;   // India only (won't match Indiana)
    if (cityQ && !text.includes(cityQ)) return false;
    const t = Date.parse(ev.startsAt);
    if (Number.isFinite(fromMs) && t < fromMs) return false;
    if (Number.isFinite(toMs) && t > toMs) return false;
    return true;
  });
}

  // --- Outside fixtures (free, cached) ---
  if (req.method === 'GET' && pathname === '/api/external-events') {
    try {
      const raw = (parsedUrl.searchParams.get('sport') || '').trim();

        const filters = {
        city: parsedUrl.searchParams.get('city') || '',
        from: parsedUrl.searchParams.get('from') || '',
        to: parsedUrl.searchParams.get('to') || ''
      };

      if (!raw || raw.toLowerCase() === 'all') {
        const events = [];
        let ready = 0;
        for (const sp of EXT_DEFAULT_SPORTS) {
          const hit = extCache.get(sp.toLowerCase());
          if (hit) { ready++; events.push(...hit.events); }
        }
        events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
        return sendJson(res, 200, {
          source: 'TheSportsDB', sport: 'all',
          warming: ready < EXT_DEFAULT_SPORTS.length,
          events: filterExternalEvents(events, filters).slice(0, 60)
        });
      }

      const sport = resolveSport(raw);
      if (!sport) {
        return sendJson(res, 400, { error: 'Enter a sport name using letters only.' });
      }
      const list = await loadExternalSport(sport);
      return sendJson(res, 200, {
        source: 'TheSportsDB', sport,
        busy: list === null,
        events: filterExternalEvents(list || [], filters).slice(0, 60)
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // ========================================================
  // STATIC FILE SERVING
  // ========================================================
  let filePath = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  try {
    filePath = decodeURIComponent(filePath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad request');
    return;
  }
  const serverDir = path.resolve(__dirname);
  const fullPath = path.resolve(serverDir, filePath);

  // Security check: ensure path stays within workspace root
  if (fullPath !== serverDir && !fullPath.startsWith(serverDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access denied');
    return;
  }

  // Security check: never serve keys, the database, server code, dotfiles or node_modules
  const baseName = path.basename(fullPath).toLowerCase();
  if (
    BLOCKED_EXTENSIONS.includes(path.extname(fullPath).toLowerCase()) ||
    baseName === 'server.js' ||
    baseName.startsWith('.') ||
    fullPath.includes(path.sep + 'node_modules' + path.sep)
  ) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>404 - Not Found</h1>');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h1>404 - Not Found</h1><p>File not found: ${pathname.replace(/[<>&]/g, '')}</p>`);
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    const stream = fs.createReadStream(fullPath);
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`🚀 AthletIQ Full-Stack Server running!`);
  console.log(`🌐 Open in your browser: http://localhost:${PORT}`);
  console.log(`📁 Database: SQLite (${DB_PATH})`);
  console.log(`==================================================\n`);
});

// Keep the default sports fresh in the background (slowly, to respect the free limit)
async function warmExternalFeed() {
  for (const sp of EXT_DEFAULT_SPORTS) {
    try { await loadExternalSport(sp); } catch (e) { console.warn('Fixture refresh failed for', sp, e.message); }
    await sleep(25000);
  }
}
setTimeout(warmExternalFeed, 10000).unref();
setInterval(warmExternalFeed, EXT_TTL_MS + 60000).unref();