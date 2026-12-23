// Mini Foot Senior — member accounts API (Cloudflare Pages Functions + D1)
// Routes: POST /api/login, POST /api/logout, GET /api/me, POST /api/admin-create (admin key required; no public sign-up),
//         POST /api/register (public sign-up form -> D1 + Meta Conversions API), POST /api/admin-registrations (admin key)
const COOKIE = "mfs_session";
const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000; // Workers limit
const MAX_FAILS = 8, FAIL_WINDOW = 15 * 60; // 8 failures / 15 min

const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const now = () => Math.floor(Date.now() / 1000);

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITER }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function sha256Hex(text) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }

function getCookie(request, name) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  return m ? m[1] : null;
}
function cookieHeader(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function sameOrigin(request) {
  const o = request.headers.get("Origin");
  if (!o) return true; // non-browser or same-origin GET-like
  return new URL(o).host === new URL(request.url).host;
}
async function readBody(request) {
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) return null;
  try { return await request.json(); } catch { return null; }
}

async function createSession(env, userId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const exp = now() + SESSION_DAYS * 86400;
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256Hex(token), userId, exp).run();
  return cookieHeader(token, SESSION_DAYS * 86400);
}
async function currentUser(env, request) {
  const token = getCookie(request, COOKIE);
  if (!token) return null;
  return await env.DB.prepare(
    "SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?"
  ).bind(await sha256Hex(token), now()).first();
}

async function tooManyFails(env, key) {
  const row = await env.DB.prepare("SELECT n, ts FROM attempts WHERE k = ?").bind(key).first();
  return !!row && now() - row.ts < FAIL_WINDOW && row.n >= MAX_FAILS;
}
async function addFail(env, key) {
  const t = now();
  await env.DB.prepare(
    "INSERT INTO attempts (k, n, ts) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ? - ts >= ? THEN 1 ELSE n + 1 END, ts = CASE WHEN ? - ts >= ? THEN ? ELSE ts END"
  ).bind(key, t, t, FAIL_WINDOW, t, FAIL_WINDOW, t).run();
}
const clearFails = (env, key) => env.DB.prepare("DELETE FROM attempts WHERE k = ?").bind(key).run();

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// ---------- Meta Conversions API ----------
// /api/register sends Lead + CompleteRegistration to Meta from the server, with the same
// event_id that merci.html then gives the browser pixel, so Meta keeps one copy of each.
// Token: Cloudflare Pages secret META_CAPI_TOKEN (never sent to the browser).
const META_DATASET_DEFAULT = "1159056349928933"; // same id as the pixel in the page <head>
const sha256 = (v) => sha256Hex(String(v).trim().toLowerCase());

async function sendMeta(env, events) {
  if (!env.META_CAPI_TOKEN) { console.log("capi_skipped", "no token"); return; }
  const payload = { data: events, access_token: env.META_CAPI_TOKEN };
  if (env.META_TEST_EVENT_CODE) payload.test_event_code = env.META_TEST_EVENT_CODE;
  const dataset = env.META_DATASET_ID || META_DATASET_DEFAULT;
  const version = env.META_API_VERSION || "v23.0";
  try {
    const r = await fetch(`https://graph.facebook.com/${version}/${dataset}/events`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) console.log("capi_error", JSON.stringify(j && j.error ? { code: j.error.code, type: j.error.type, message: String(j.error.message || "").slice(0, 300) } : { status: r.status }));
    else console.log("capi_ok", j.events_received);
  } catch (e) { console.log("capi_fetch_failed", String(e && e.message || e).slice(0, 200)); }
}

// ---------- registrations (form on inscription.html, stored in D1) ----------
const AGES = { "30-34": "30 – 34 ans", "35-44": "35 – 44 ans", "45-54": "45 – 54 ans", "55-65": "55 – 65 ans" };
const OFFERS = { "290-1m": "290 MAD / mois", "790-3m": "790 MAD / 3 mois" };
const REG_MAX = 6, REG_WINDOW = 60 * 60; // 6 sign-ups per hour per IP

function normPhone(raw) {
  // Moroccan mobile only: 10 digits 05/06/07..., or +212 / 00212 / 212 followed by 9 digits
  let d = String(raw || "").replace(/[\s.\-()]/g, "");
  if (d.startsWith("+")) d = d.slice(1); else if (d.startsWith("00")) d = d.slice(2);
  if (/^0[5-7]\d{8}$/.test(d)) return "212" + d.slice(1);
  if (/^212[5-7]\d{8}$/.test(d)) return d;
  return null;
}

// Where a sign-up came from. Uses the first landing link kept by track.js (utm_*, fbclid, gclid)
// and the referring site; falls back to the sign-up page's own link.
function sourceOf(body, request) {
  const host = new URL(request.url).host;
  const src = body && typeof body.src === "object" && body.src ? body.src : {};
  let q = typeof src.q === "string" ? src.q.slice(0, 600) : "";
  let ref = typeof src.ref === "string" ? src.ref.slice(0, 120).toLowerCase() : "";
  if (!/^[a-z0-9.-]*$/.test(ref)) ref = "";
  if (!q) { try { const u = new URL(String(body.url || "")); if (u.host === host) q = u.search.slice(1, 600); } catch {} }
  const p = new URLSearchParams(q);
  const us = (p.get("utm_source") || "").toLowerCase(), um = (p.get("utm_medium") || "").toLowerCase();
  const paid = /(paid|cpc|ppc|cpm|ads?$|^ad|sponsor|boost)/.test(um) || !!p.get("utm_id") || /^(meta|fb_ad|facebook_ads|ig_ad|an)$/.test(us);
  const isIg = /instagram|^ig$/.test(us) || /instagram\.com$/.test(ref);
  const isFb = /facebook|^fb$|^meta$/.test(us) || /(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/.test(ref);
  let channel;
  if (p.get("gclid") || /google/.test(us) || /(^|\.)google\.[a-z.]+$/.test(ref)) channel = p.get("gclid") || paid ? "Google (pub)" : "Google";
  else if (p.get("fbclid") || isIg || isFb) {
    if (paid) channel = "Meta (pub)";
    else if (isIg) channel = "Instagram";
    else if (isFb) channel = "Facebook";
    else channel = "Facebook / Instagram";
  }
  else if (/whatsapp/.test(us) || /whatsapp\.com$|wa\.me$/.test(ref)) channel = "WhatsApp";
  else if (p.get("ttclid") || /tiktok/.test(us) || /tiktok\.com$/.test(ref)) channel = paid || p.get("ttclid") ? "TikTok (pub)" : "TikTok";
  else if (us) channel = us.slice(0, 30);
  else if (ref) channel = "Autre site";
  else channel = "Direct";
  let dq = q; try { dq = decodeURIComponent(q.replace(/\+/g, " ")); } catch {}
  const detail = [dq ? dq.replace(/&/g, " · ") : "", ref ? "via " + ref : ""].filter(Boolean).join(" · ").slice(0, 400);
  return { channel, detail };
}

async function register(request, env, ctx) {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: "forbidden" }, 403);
  const body = await readBody(request);
  if (!body) return json({ ok: false, error: "invalid" }, 400);
  if (body.website) return json({ ok: true }); // honeypot: bots fill the hidden field
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  const rKey = "reg:" + ip;
  const row = await env.DB.prepare("SELECT n, ts FROM attempts WHERE k = ?").bind(rKey).first();
  if (row && now() - row.ts < REG_WINDOW && row.n >= REG_MAX) return json({ ok: false, error: "too_many" }, 429);

  const name = String(body.name || "").trim().replace(/\s+/g, " ");
  const age = String(body.age || ""), offer = String(body.offer || "");
  const phone = normPhone(body.phone);
  const bad = [];
  if (name.length < 3 || name.length > 80 || !/\p{L}/u.test(name)) bad.push("name");
  if (!AGES[age]) bad.push("age");
  if (!phone) bad.push("phone");
  if (!OFFERS[offer]) bad.push("offer");
  if (bad.length) return json({ ok: false, error: "invalid", fields: bad }, 400);
  const eid = /^[a-z0-9]{6,24}$/.test(String(body.event_id || "")) ? String(body.event_id) : hex(crypto.getRandomValues(new Uint8Array(8)));
  const lang = body.lang === "fr" ? "fr" : "ar";
  const { channel, detail } = sourceOf(body, request);

  const t = now();
  await env.DB.prepare("INSERT INTO registrations (created_at, name, age_range, phone, offer, lang, source, channel, event_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')")
    .bind(t, name, age, "+" + phone, offer, lang, detail, channel, eid).run();
  await env.DB.prepare(
    "INSERT INTO attempts (k, n, ts) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ? - ts >= ? THEN 1 ELSE n + 1 END, ts = CASE WHEN ? - ts >= ? THEN ? ELSE ts END"
  ).bind(rKey, t, t, REG_WINDOW, t, REG_WINDOW, t).run();

  // server copy for Meta (hashed name + phone, as Meta asks)
  const parts = name.split(" ");
  const clean = (v, re) => (typeof v === "string" && v.length < 300 && re.test(v)) ? v : undefined;
  let sourceUrl = new URL(request.url).origin + "/inscription.html";
  try { const u = new URL(String(body.url || "")); if (u.host === new URL(request.url).host) sourceUrl = u.href; } catch {}
  const user_data = {
    ph: [await sha256(phone)], fn: [await sha256(parts[0])], country: [await sha256("ma")],
    client_ip_address: ip !== "?" ? ip : undefined,
    client_user_agent: request.headers.get("User-Agent") || undefined,
    fbp: clean(body.fbp, /^fb\.\d\.\d+\.\d+$/),
    fbc: clean(body.fbc, /^fb\.\d\.\d+\.[\w-]+$/),
  };
  if (parts.length > 1) user_data.ln = [await sha256(parts.slice(1).join(" "))];
  const base = { event_time: t, action_source: "website", event_source_url: sourceUrl, user_data };
  const value = offer === "790-3m" ? 790 : 290;
  const job = sendMeta(env, [
    { ...base, event_name: "Lead", event_id: "lead-" + eid, custom_data: { content_name: "Inscription Mini Foot Senior", content_category: "Inscription", value, currency: "MAD" } },
    { ...base, event_name: "CompleteRegistration", event_id: "reg-" + eid, custom_data: { content_name: "Inscription Mini Foot Senior", status: true, value, currency: "MAD" } },
  ]);
  if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  return json({ ok: true });
}

async function adminOk(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  const aKey = "adm:" + ip;
  if (await tooManyFails(env, aKey)) return "too_many";
  const adminKey = env.ADMIN_KEY || "";
  const given = request.headers.get("X-Admin-Key") || "";
  if (adminKey.length < 12 || !safeEqual(await sha256Hex(given), await sha256Hex(adminKey))) { await addFail(env, aKey); return "forbidden"; }
  return "ok";
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const r0 = (params.path || []).join("/");
  if (r0 === "register") {
    if (request.method !== "POST") return json({ ok: false, error: "not_found" }, 404);
    if (!env.DB) return json({ ok: false, error: "server_config" }, 500);
    return register(request, env, context);
  }
  if (r0 === "admin-registrations") {
    if (request.method !== "POST") return json({ ok: false, error: "not_found" }, 404);
    if (!env.DB) return json({ ok: false, error: "server_config" }, 500);
    if (!sameOrigin(request)) return json({ ok: false, error: "forbidden" }, 403);
    const a = await adminOk(request, env);
    if (a !== "ok") return json({ ok: false, error: a }, a === "too_many" ? 429 : 403);
    const rows = await env.DB.prepare("SELECT id, created_at, name, age_range, phone, offer, lang, source, channel, status FROM registrations ORDER BY id DESC LIMIT 1000").all();
    return json({ ok: true, ages: AGES, offers: OFFERS, rows: rows.results || [] });
  }
  if (!env.DB) return json({ ok: false, error: "server_config" }, 500);
  const route = (params.path || []).join("/");
  const method = request.method;

  if (route === "me" && method === "GET") {
    const user = await currentUser(env, request);
    return user ? json({ ok: true, user: { name: user.name, email: user.email } }) : json({ ok: false }, 401);
  }
  if (method !== "POST") return json({ ok: false, error: "not_found" }, 404);
  if (!sameOrigin(request)) return json({ ok: false, error: "forbidden" }, 403);

  if (route === "logout") {
    const token = getCookie(request, COOKIE);
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
  }

  const body = await readBody(request);
  if (!body) return json({ ok: false, error: "invalid" }, 400);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const ip = request.headers.get("CF-Connecting-IP") || "?";

  if (route === "admin-create") {
    // Accounts are created by the administrator only (secret ADMIN_KEY set in Cloudflare).
    const adminKey = env.ADMIN_KEY || "";
    const given = request.headers.get("X-Admin-Key") || "";
    const aKey = "adm:" + ip;
    if (await tooManyFails(env, aKey)) return json({ ok: false, error: "too_many" }, 429);
    if (adminKey.length < 12 || !safeEqual(await sha256Hex(given), await sha256Hex(adminKey))) {
      await addFail(env, aKey);
      return json({ ok: false, error: "forbidden" }, 403);
    }
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    if (!EMAIL_RE.test(email) || name.length < 2 || name.length > 80 || password.length < 8 || password.length > 200)
      return json({ ok: false, error: "invalid" }, 400);
    const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
    if (exists) return json({ ok: false, error: "email_taken" }, 409);
    const { hash, salt } = await hashPassword(password);
    try {
      await env.DB.prepare("INSERT INTO users (name, email, pw_hash, pw_salt, created_at) VALUES (?, ?, ?, ?, ?)").bind(name, email, hash, salt, now()).run();
    } catch { return json({ ok: false, error: "email_taken" }, 409); }
    return json({ ok: true });
  }

  if (route === "login") {
    if (!EMAIL_RE.test(email) || !password || password.length > 200) return json({ ok: false, error: "bad_credentials" }, 401);
    const key = "login:" + email + ":" + ip;
    if (await tooManyFails(env, key)) return json({ ok: false, error: "too_many" }, 429);
    const user = await env.DB.prepare("SELECT id, pw_hash, pw_salt FROM users WHERE email = ?").bind(email).first();
    // always hash, so timing does not reveal whether the e-mail exists
    const calc = await hashPassword(password, user ? user.pw_salt : "AAAAAAAAAAAAAAAAAAAAAA==");
    if (!user || !safeEqual(calc.hash, user.pw_hash)) { await addFail(env, key); return json({ ok: false, error: "bad_credentials" }, 401); }
    await clearFails(env, key);
    const cookie = await createSession(env, user.id);
    return json({ ok: true }, 200, { "Set-Cookie": cookie });
  }

  return json({ ok: false, error: "not_found" }, 404);
}
