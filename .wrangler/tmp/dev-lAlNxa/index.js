var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.ts
function getCookieValue(cookieHeader, name) {
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}
__name(getCookieValue, "getCookieValue");
function isOwnerRole(role) {
  return role !== "staff";
}
__name(isOwnerRole, "isOwnerRole");
async function requireShopSession(request, url, secret) {
  const authHeader = request.headers.get("Authorization") || "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
  const queryToken = url.searchParams.get("token") || "";
  const cookieToken = getCookieValue(request.headers.get("Cookie") || "", "pp_session");
  const token = bearer || queryToken || cookieToken;
  if (!token) return null;
  const payload = await verifyJwt(token, secret);
  if (!payload || !payload.email) return null;
  return {
    email: String(payload.email).toLowerCase(),
    name: String(payload.name || ""),
    picture: payload.picture ? String(payload.picture) : void 0,
    role: String(payload.role || "owner"),
    shop_id: payload.shop_id ? String(payload.shop_id).toLowerCase() : void 0,
    staff_id: payload.staff_id ? String(payload.staff_id) : void 0
  };
}
__name(requireShopSession, "requireShopSession");
async function canAccessShop(env, shopId, userEmail, superAdminEmail) {
  if (userEmail.toLowerCase() === superAdminEmail.toLowerCase()) return true;
  const shop = await env.DB.prepare(`SELECT owner_email FROM shops WHERE shop_id = ?`).bind(shopId.toLowerCase()).first();
  if (!shop) return false;
  return (shop.owner_email || "").trim().toLowerCase() === userEmail.toLowerCase();
}
__name(canAccessShop, "canAccessShop");
var DEFAULT_JWT_SECRET = "purgeprint_super_secret_jwt_key_2026_suryasaya";
var DEFAULT_ADMIN_EMAIL = "suryasaya096@gmail.com";
var DEFAULT_ADMIN_PASS = "PurgePrint@2026!";
function corsHeaders(origin = "*") {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With"
  };
}
__name(corsHeaders, "corsHeaders");
function jsonResponse(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin)
    }
  });
}
__name(jsonResponse, "jsonResponse");
function jsonWithSessionCookie(data, token, status = 200, origin = "*", maxAgeSec = 60 * 60 * 24 * 7) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `pp_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`,
      ...corsHeaders(origin)
    }
  });
}
__name(jsonWithSessionCookie, "jsonWithSessionCookie");
function hexFromBytes(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hexFromBytes, "hexFromBytes");
function bytesFromHex(hex) {
  const clean = hex.trim();
  const out = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
__name(bytesFromHex, "bytesFromHex");
async function hashSecretPBKDF2(plain) {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(plain),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 1e5, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `pbkdf2$100000$${hexFromBytes(salt)}$${hexFromBytes(new Uint8Array(derived))}`;
}
__name(hashSecretPBKDF2, "hashSecretPBKDF2");
async function verifySecretPBKDF2(plain, stored) {
  try {
    const parts = stored.split("$");
    if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
    const iterations = parseInt(parts[1], 10);
    const salt = bytesFromHex(parts[2]);
    const expected = bytesFromHex(parts[3]);
    if (!iterations || salt.length === 0 || expected.length === 0) return false;
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(plain),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
        keyMaterial,
        expected.length * 8
      )
    );
    if (derived.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < derived.length; i++) {
      diff |= derived[i] ^ expected[i];
    }
    return diff === 0;
  } catch {
    return false;
  }
}
__name(verifySecretPBKDF2, "verifySecretPBKDF2");
async function generateUniqueShopCode(db) {
  for (let i = 0; i < 12; i++) {
    const num = 1e3 + Math.floor(Math.random() * 9e3);
    const code = `PP-${num}`;
    const existing = await db.prepare(`SELECT 1 FROM shops WHERE shop_code = ?`).bind(code).first();
    if (!existing) return code;
  }
  return `PP-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}
__name(generateUniqueShopCode, "generateUniqueShopCode");
var authSchemaReady = false;
async function ensureAuthSchema(db) {
  if (authSchemaReady) return;
  try {
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT DEFAULT '',
        password_hash TEXT DEFAULT NULL,
        google_id TEXT DEFAULT NULL UNIQUE,
        role TEXT DEFAULT 'owner',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      )`
    ).run();
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS shop_staff (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        name TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        role TEXT DEFAULT 'staff',
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (shop_id) REFERENCES shops(shop_id) ON DELETE CASCADE
      )`
    ).run();
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS auth_rate_limits (
        key TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL
      )`
    ).run();
    try {
      await db.prepare(`ALTER TABLE shops ADD COLUMN shop_code TEXT DEFAULT NULL`).run();
    } catch {
    }
    try {
      await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_shop_code ON shops(shop_code)`).run();
    } catch {
    }
    authSchemaReady = true;
  } catch (err) {
    console.error("ensureAuthSchema error:", err);
  }
}
__name(ensureAuthSchema, "ensureAuthSchema");
function base64UrlEncodeBytes(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(base64UrlEncodeBytes, "base64UrlEncodeBytes");
function base64UrlEncode(str) {
  return base64UrlEncodeBytes(new TextEncoder().encode(str));
}
__name(base64UrlEncode, "base64UrlEncode");
function base64UrlDecodeBytes(str) {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
__name(base64UrlDecodeBytes, "base64UrlDecodeBytes");
function base64UrlDecode(str) {
  return new TextDecoder().decode(base64UrlDecodeBytes(str));
}
__name(base64UrlDecode, "base64UrlDecode");
async function signJwt(payload, secret) {
  const enc = new TextEncoder();
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `${encodedHeader}.${encodedPayload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  const encodedSignature = base64UrlEncodeBytes(new Uint8Array(signature));
  return `${data}.${encodedSignature}`;
}
__name(signJwt, "signJwt");
async function verifyJwt(token, secret) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, signatureB64] = parts;
    const data = `${headerB64}.${payloadB64}`;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlDecodeBytes(signatureB64);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(data));
    if (!valid) return null;
    const payload = JSON.parse(base64UrlDecode(payloadB64));
    if (payload.exp && Date.now() / 1e3 > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
__name(verifyJwt, "verifyJwt");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "*";
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin)
      });
    }
    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    const secret = env.ADMIN_JWT_SECRET || DEFAULT_JWT_SECRET;
    const superAdminEmail = (env.SUPER_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).toLowerCase();
    try {
      await ensureAuthSchema(env.DB);
      if (url.pathname === "/api/health") {
        return jsonResponse({ status: "ok", service: "PurgePrint Cloudflare API", time: (/* @__PURE__ */ new Date()).toISOString() });
      }
      if (url.pathname === "/api/auth/google/start" && request.method === "GET") {
        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
          return new Response(
            `<!DOCTYPE html><html><body style="font-family:system-ui;background:#222831;color:#EFE8DD;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;"><div style="max-width:460px;background:#303841;padding:28px;border-radius:16px;border:1px solid #FF5722;"><h2 style="margin:0 0 10px;color:#FF5722;">Google OAuth Not Configured</h2><p style="font-size:14px;line-height:1.5;color:#EFE8DDcc;">Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> via Wrangler secrets to enable Google Sign-In.</p><p style="font-size:12px;color:#76ABAE;">Redirect URI: ${url.origin}/api/auth/google/callback</p></div></body></html>`,
            { status: 500, headers: { "Content-Type": "text/html" } }
          );
        }
        const requestedRedirect = url.searchParams.get("redirect_to") || `${url.origin}/shop-panel`;
        const isSafeRedirect = requestedRedirect.startsWith(url.origin) || requestedRedirect.startsWith("https://purgeprint.com") || requestedRedirect.startsWith("https://www.purgeprint.com") || requestedRedirect.startsWith("http://127.0.0.1:") || requestedRedirect.startsWith("http://localhost:");
        const finalRedirect = isSafeRedirect ? requestedRedirect : `${url.origin}/shop-panel`;
        const stateToken = await signJwt(
          { redirect_to: finalRedirect, exp: Math.floor(Date.now() / 1e3) + 600 },
          secret
        );
        const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
        googleUrl.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
        googleUrl.searchParams.set("response_type", "code");
        googleUrl.searchParams.set("scope", "openid email profile");
        googleUrl.searchParams.set("prompt", "select_account");
        googleUrl.searchParams.set("state", stateToken);
        return Response.redirect(googleUrl.toString(), 302);
      }
      if (url.pathname === "/api/auth/google/callback" && request.method === "GET") {
        const code = url.searchParams.get("code");
        const stateStr = url.searchParams.get("state") || "";
        const errParam = url.searchParams.get("error");
        const statePayload = await verifyJwt(stateStr, secret);
        const redirectTo = String(statePayload?.redirect_to || `${url.origin}/shop-panel`);
        const sep = redirectTo.includes("?") ? "&" : "?";
        if (errParam || !code) {
          return Response.redirect(`${redirectTo}${sep}auth_error=${encodeURIComponent(errParam || "Cancelled")}`, 302);
        }
        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
          return Response.redirect(`${redirectTo}${sep}auth_error=oauth_not_configured`, 302);
        }
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${url.origin}/api/auth/google/callback`,
            grant_type: "authorization_code"
          })
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          return Response.redirect(
            `${redirectTo}${sep}auth_error=${encodeURIComponent(tokenData.error_description || "Token exchange failed")}`,
            302
          );
        }
        const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
          headers: { Authorization: `Bearer ${tokenData.access_token}` }
        });
        const userInfo = await userRes.json();
        if (!userInfo.email) {
          return Response.redirect(`${redirectTo}${sep}auth_error=missing_email`, 302);
        }
        const email = userInfo.email.toLowerCase();
        const googleId = userInfo.id ? String(userInfo.id) : null;
        const displayName = userInfo.name || email.split("@")[0];
        const existingUser = await env.DB.prepare(
          `SELECT id, google_id FROM users WHERE LOWER(email) = ? LIMIT 1`
        ).bind(email).first();
        if (existingUser) {
          if (googleId && !existingUser.google_id) {
            await env.DB.prepare(
              `UPDATE users SET google_id = ?, name = CASE WHEN name = '' THEN ? ELSE name END, updated_at = datetime('now') WHERE id = ?`
            ).bind(googleId, displayName, existingUser.id).run();
          }
        } else {
          await env.DB.prepare(
            `INSERT INTO users (id, email, name, password_hash, google_id, role) VALUES (?, ?, ?, NULL, ?, 'owner')`
          ).bind(crypto.randomUUID(), email, displayName, googleId).run();
        }
        const authJwt = await signJwt(
          {
            sub: userInfo.id || email,
            email,
            name: displayName,
            picture: userInfo.picture || "",
            role: email === superAdminEmail ? "super_admin" : "owner",
            exp: Math.floor(Date.now() / 1e3) + 86400 * 7
          },
          secret
        );
        return Response.redirect(`${redirectTo}${sep}auth_token=${encodeURIComponent(authJwt)}`, 302);
      }
      if (url.pathname === "/api/auth/me" && request.method === "GET") {
        const session = await requireShopSession(request, url, secret);
        if (!session) {
          return jsonResponse({ ok: false, error: "Unauthorized: Sign in required" }, 401, origin);
        }
        let shop = null;
        if (session.role === "staff" && session.shop_id) {
          shop = await env.DB.prepare(
            `SELECT shop_id, shop_name, owner_name, owner_email, shop_code, status, last_active_at, created_at
             FROM shops
             WHERE shop_id = ?
             LIMIT 1`
          ).bind(session.shop_id).first();
        } else {
          shop = await env.DB.prepare(
            `SELECT shop_id, shop_name, owner_name, owner_email, shop_code, status, last_active_at, created_at
             FROM shops
             WHERE LOWER(owner_email) = ?
             ORDER BY created_at DESC
             LIMIT 1`
          ).bind(session.email).first();
        }
        if (shop && !shop.shop_code) {
          const generatedCode = await generateUniqueShopCode(env.DB);
          await env.DB.prepare(`UPDATE shops SET shop_code = ? WHERE shop_id = ?`).bind(generatedCode, shop.shop_id).run();
          shop.shop_code = generatedCode;
        }
        return jsonResponse({ ok: true, user: session, shop: shop || null }, 200, origin);
      }
      if (url.pathname === "/api/auth/signup" && request.method === "POST") {
        const body = await request.json();
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";
        const confirmPassword = body.confirmPassword || "";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ ok: false, error: "Please enter a valid email address." }, 400, origin);
        }
        if (password.length < 8) {
          return jsonResponse({ ok: false, error: "Password must be at least 8 characters long." }, 400, origin);
        }
        if (password !== confirmPassword) {
          return jsonResponse({ ok: false, error: "Passwords do not match." }, 400, origin);
        }
        const existingUser = await env.DB.prepare(
          `SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1`
        ).bind(email).first();
        if (existingUser) {
          return jsonResponse(
            { ok: false, error: "An account with this email already exists. Please sign in." },
            409,
            origin
          );
        }
        const userId = crypto.randomUUID();
        const displayName = (body.name || email.split("@")[0]).trim();
        const passwordHash = await hashSecretPBKDF2(password);
        const role = email === superAdminEmail ? "super_admin" : "owner";
        await env.DB.prepare(
          `INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)`
        ).bind(userId, email, displayName, passwordHash, role).run();
        const existingShop = await env.DB.prepare(
          `SELECT shop_id, shop_code FROM shops WHERE LOWER(owner_email) = ? LIMIT 1`
        ).bind(email).first();
        if (existingShop && !existingShop.shop_code) {
          const code = await generateUniqueShopCode(env.DB);
          await env.DB.prepare(`UPDATE shops SET shop_code = ? WHERE shop_id = ?`).bind(code, existingShop.shop_id).run();
        }
        const token = await signJwt(
          {
            sub: userId,
            email,
            name: displayName,
            role,
            exp: Math.floor(Date.now() / 1e3) + 60 * 60 * 24 * 7
          },
          secret
        );
        return jsonWithSessionCookie({ ok: true, token }, token, 201, origin);
      }
      if (url.pathname === "/api/auth/login" && request.method === "POST") {
        const body = await request.json();
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";
        if (!email || !password) {
          return jsonResponse({ ok: false, error: "Email and password are required." }, 400, origin);
        }
        const user = await env.DB.prepare(
          `SELECT id, email, name, password_hash, role FROM users WHERE LOWER(email) = ? LIMIT 1`
        ).bind(email).first();
        if (!user) {
          return jsonResponse({ ok: false, error: "Invalid email or password." }, 401, origin);
        }
        if (!user.password_hash) {
          return jsonResponse(
            {
              ok: false,
              error: 'This account was created with Google. Please click "Continue with Google" to sign in.'
            },
            400,
            origin
          );
        }
        const valid = await verifySecretPBKDF2(password, user.password_hash);
        if (!valid) {
          return jsonResponse({ ok: false, error: "Invalid email or password." }, 401, origin);
        }
        const role = email === superAdminEmail ? "super_admin" : user.role || "owner";
        const token = await signJwt(
          {
            sub: user.id,
            email: user.email.toLowerCase(),
            name: user.name || email.split("@")[0],
            role,
            exp: Math.floor(Date.now() / 1e3) + 60 * 60 * 24 * 7
          },
          secret
        );
        return jsonWithSessionCookie({ ok: true, token }, token, 200, origin);
      }
      if (url.pathname === "/api/auth/staff-login" && request.method === "POST") {
        const body = await request.json();
        const rawCode = (body.shop_code || body.shop_id || "").trim().toUpperCase();
        const pin = (body.pin || "").trim();
        if (!rawCode || !/^\d{4,6}$/.test(pin)) {
          return jsonResponse({ ok: false, error: "Shop Code and 4\u20136 digit Staff PIN are required." }, 400, origin);
        }
        const clientIp = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown";
        const rateKey = `staff:${clientIp}:${rawCode}`;
        const nowMs = Date.now();
        const windowMs = 15 * 60 * 1e3;
        const rateRow = await env.DB.prepare(
          `SELECT attempts, window_start FROM auth_rate_limits WHERE key = ?`
        ).bind(rateKey).first();
        if (rateRow && nowMs - rateRow.window_start < windowMs && rateRow.attempts >= 5) {
          return jsonResponse(
            { ok: false, error: "Too many failed PIN attempts. Please try again in 15 minutes." },
            429,
            origin
          );
        }
        const shop = await env.DB.prepare(
          `SELECT shop_id, shop_name, owner_email, shop_code FROM shops WHERE UPPER(shop_code) = ? OR LOWER(shop_id) = ? LIMIT 1`
        ).bind(rawCode, rawCode.toLowerCase()).first();
        let matchedStaff = null;
        if (shop) {
          const staffRows = await env.DB.prepare(
            `SELECT id, name, pin_hash, role FROM shop_staff WHERE shop_id = ? AND is_active = 1`
          ).bind(shop.shop_id).all();
          for (const row of staffRows.results || []) {
            if (await verifySecretPBKDF2(pin, row.pin_hash)) {
              matchedStaff = { id: row.id, name: row.name, role: row.role || "staff" };
              break;
            }
          }
        }
        if (!shop || !matchedStaff) {
          const nextAttempts = rateRow && nowMs - rateRow.window_start < windowMs ? rateRow.attempts + 1 : 1;
          const nextWindowStart = rateRow && nowMs - rateRow.window_start < windowMs ? rateRow.window_start : nowMs;
          await env.DB.prepare(
            `INSERT INTO auth_rate_limits (key, attempts, window_start) VALUES (?, ?, ?)
             ON CONFLICT(key) DO UPDATE SET attempts = excluded.attempts, window_start = excluded.window_start`
          ).bind(rateKey, nextAttempts, nextWindowStart).run();
          return jsonResponse({ ok: false, error: "Invalid Shop Code or Staff PIN." }, 401, origin);
        }
        await env.DB.prepare(`DELETE FROM auth_rate_limits WHERE key = ?`).bind(rateKey).run();
        const token = await signJwt(
          {
            staff_id: matchedStaff.id,
            email: (shop.owner_email || `${shop.shop_id}@staff.purgeprint.local`).toLowerCase(),
            name: matchedStaff.name,
            role: "staff",
            shop_id: shop.shop_id,
            shop_code: shop.shop_code || rawCode,
            exp: Math.floor(Date.now() / 1e3) + 60 * 60 * 12
          },
          secret
        );
        return jsonWithSessionCookie({ ok: true, token }, token, 200, origin, 60 * 60 * 12);
      }
      if (url.pathname === "/api/shop/staff" || url.pathname.startsWith("/api/shop/staff/")) {
        const session = await requireShopSession(request, url, secret);
        if (!session) {
          return jsonResponse({ ok: false, error: "Unauthorized" }, 401, origin);
        }
        if (!isOwnerRole(session.role)) {
          return jsonResponse({ ok: false, error: "Forbidden: Owner access required" }, 403, origin);
        }
        const requestedShopId = (url.searchParams.get("shop_id") || "").trim().toLowerCase();
        const ownerShop = requestedShopId ? await env.DB.prepare(
          `SELECT shop_id, shop_code, owner_email FROM shops WHERE shop_id = ? LIMIT 1`
        ).bind(requestedShopId).first() : await env.DB.prepare(
          `SELECT shop_id, shop_code, owner_email FROM shops WHERE LOWER(owner_email) = ? ORDER BY created_at DESC LIMIT 1`
        ).bind(session.email).first();
        if (!ownerShop || ownerShop.owner_email.toLowerCase() !== session.email && session.email !== superAdminEmail) {
          return jsonResponse({ ok: false, error: "Shop not found or forbidden" }, 403, origin);
        }
        if (!ownerShop.shop_code) {
          const generatedCode = await generateUniqueShopCode(env.DB);
          await env.DB.prepare(`UPDATE shops SET shop_code = ? WHERE shop_id = ?`).bind(generatedCode, ownerShop.shop_id).run();
          ownerShop.shop_code = generatedCode;
        }
        if (request.method === "GET" && url.pathname === "/api/shop/staff") {
          const list = await env.DB.prepare(
            `SELECT id, shop_id, name, role, is_active, created_at
             FROM shop_staff
             WHERE shop_id = ?
             ORDER BY created_at DESC`
          ).bind(ownerShop.shop_id).all();
          return jsonResponse(
            {
              ok: true,
              shop_id: ownerShop.shop_id,
              shop_code: ownerShop.shop_code,
              staff: list.results || []
            },
            200,
            origin
          );
        }
        if (request.method === "POST" && url.pathname === "/api/shop/staff") {
          const body = await request.json();
          const name = (body.name || "").trim();
          const pin = (body.pin || "").trim();
          if (!name) {
            return jsonResponse({ ok: false, error: "Staff name is required." }, 400, origin);
          }
          if (!/^\d{4,6}$/.test(pin)) {
            return jsonResponse({ ok: false, error: "PIN must be 4 to 6 digits." }, 400, origin);
          }
          const staffId = crypto.randomUUID();
          const pinHash = await hashSecretPBKDF2(pin);
          await env.DB.prepare(
            `INSERT INTO shop_staff (id, shop_id, name, pin_hash, role, is_active) VALUES (?, ?, ?, ?, 'staff', 1)`
          ).bind(staffId, ownerShop.shop_id, name, pinHash).run();
          return jsonResponse(
            {
              ok: true,
              staff: {
                id: staffId,
                shop_id: ownerShop.shop_id,
                name,
                role: "staff",
                is_active: 1,
                created_at: (/* @__PURE__ */ new Date()).toISOString()
              }
            },
            201,
            origin
          );
        }
        const staffIdFromPath = url.pathname.startsWith("/api/shop/staff/") ? url.pathname.slice("/api/shop/staff/".length).trim() : "";
        if (request.method === "PATCH") {
          const body = await request.json();
          const targetId = staffIdFromPath || (body.id || "").trim();
          if (!targetId) {
            return jsonResponse({ ok: false, error: "Staff ID required." }, 400, origin);
          }
          const nextActive = body.is_active ? 1 : 0;
          await env.DB.prepare(
            `UPDATE shop_staff SET is_active = ? WHERE id = ? AND shop_id = ?`
          ).bind(nextActive, targetId, ownerShop.shop_id).run();
          return jsonResponse({ ok: true, id: targetId, is_active: nextActive }, 200, origin);
        }
        if (request.method === "DELETE") {
          const targetId = staffIdFromPath || (url.searchParams.get("id") || "").trim();
          if (!targetId) {
            return jsonResponse({ ok: false, error: "Staff ID required." }, 400, origin);
          }
          await env.DB.prepare(
            `DELETE FROM shop_staff WHERE id = ? AND shop_id = ?`
          ).bind(targetId, ownerShop.shop_id).run();
          return jsonResponse({ ok: true, deleted: targetId }, 200, origin);
        }
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, origin);
      }
      if (url.pathname === "/api/shops/register-or-update" && request.method === "POST") {
        const session = await requireShopSession(request, url, secret);
        if (!session) {
          return jsonResponse({ error: "Unauthorized: Sign in required" }, 401, origin);
        }
        if (!isOwnerRole(session.role)) {
          return jsonResponse({ error: "Forbidden: Owner access required" }, 403, origin);
        }
        const body = await request.json();
        const shopId = (body.shop_id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
        const shopName = (body.shop_name || "").trim();
        if (!shopId || !shopName) {
          return jsonResponse({ error: "shop_id and shop_name are required" }, 400, origin);
        }
        const existing = await env.DB.prepare(`SELECT owner_email, shop_code FROM shops WHERE shop_id = ?`).bind(shopId).first();
        if (existing && existing.owner_email && existing.owner_email.toLowerCase() !== session.email && session.email !== superAdminEmail) {
          return jsonResponse(
            { error: `Shop ID "${shopId}" is already registered to another owner account.` },
            403,
            origin
          );
        }
        const shopCode = existing?.shop_code || await generateUniqueShopCode(env.DB);
        const now = Date.now();
        const resolvedOwnerName = (body.owner_name || session.name || "Store Counter").trim();
        await env.DB.prepare(
          `INSERT INTO shops (shop_id, shop_name, owner_name, owner_email, shop_code, device_id, status, last_active_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'online', ?, datetime('now'))
           ON CONFLICT(shop_id) DO UPDATE SET
             shop_name = excluded.shop_name,
             owner_name = CASE WHEN excluded.owner_name != '' THEN excluded.owner_name ELSE shops.owner_name END,
             owner_email = excluded.owner_email,
             shop_code = COALESCE(shops.shop_code, excluded.shop_code),
             device_id = CASE WHEN excluded.device_id != '' THEN excluded.device_id ELSE shops.device_id END,
             status = 'online',
             last_active_at = excluded.last_active_at,
             updated_at = datetime('now')`
        ).bind(shopId, shopName, resolvedOwnerName, session.email, shopCode, body.device_id || "", now).run();
        await env.DB.prepare(
          `INSERT OR IGNORE INTO shop_analytics (shop_id, total_prints, total_pages_printed, total_scans, total_revenue)
           VALUES (?, 0, 0, 0, 0.0)`
        ).bind(shopId).run();
        return jsonResponse(
          { ok: true, shop_id: shopId, shop_name: shopName, shop_code: shopCode, owner_email: session.email, status: "online" },
          200,
          origin
        );
      }
      if (url.pathname === "/api/shops/upi" && request.method === "POST") {
        try {
          const session = await requireShopSession(request, url, secret);
          if (!session) return jsonResponse({ error: "Unauthorized" }, 401, origin);
          if (!isOwnerRole(session.role)) {
            return jsonResponse({ error: "Forbidden: Owner access required" }, 403, origin);
          }
          const body = await request.json();
          const sid = (body.shop_id || "").trim().toLowerCase();
          if (!sid || !await canAccessShop(env, sid, session.email, superAdminEmail)) {
            return jsonResponse({ error: "Forbidden" }, 403, origin);
          }
          await env.DB.prepare(`UPDATE shops SET upi_id = ?, payee_name = ? WHERE shop_id = ?`).bind((body.upi_id || "").trim(), (body.payee_name || "").trim(), sid).run();
          return jsonResponse({ ok: true, shop_id: sid, upi_id: (body.upi_id || "").trim() }, 200, origin);
        } catch (err) {
          return jsonResponse({ error: err instanceof Error ? err.message : "Failed to save UPI" }, 500, origin);
        }
      }
      if (url.pathname === "/api/shops/heartbeat" && request.method === "POST") {
        const session = await requireShopSession(request, url, secret);
        if (!session) return jsonResponse({ error: "Unauthorized" }, 401, origin);
        const body = await request.json();
        const shopId = (body.shop_id || "").trim().toLowerCase();
        if (!shopId) return jsonResponse({ error: "shop_id required" }, 400, origin);
        if (!await canAccessShop(env, shopId, session.email, superAdminEmail)) {
          return jsonResponse({ error: "Forbidden: You do not own this shop" }, 403, origin);
        }
        const now = Date.now();
        await env.DB.prepare(
          `UPDATE shops SET status = 'online', last_active_at = ?, updated_at = datetime('now') WHERE shop_id = ?`
        ).bind(now, shopId).run();
        return jsonResponse({ ok: true, timestamp: now }, 200, origin);
      }
      const shopStatusMatch = url.pathname.match(/^\/api\/shops\/([^/]+)\/status$/);
      if (shopStatusMatch && request.method === "GET") {
        const shopId = shopStatusMatch[1].toLowerCase();
        const shop = await env.DB.prepare(
          `SELECT shop_id, shop_name, owner_name, status, last_active_at, upi_id, payee_name FROM shops WHERE shop_id = ?`
        ).bind(shopId).first();
        if (!shop) {
          return jsonResponse({ ok: false, error: "Shop not found", is_live: false }, 404, origin);
        }
        const isLive = shop.last_active_at ? Date.now() - shop.last_active_at <= 9e4 : false;
        return jsonResponse({ ok: true, shop, is_live: isLive }, 200, origin);
      }
      if (url.pathname === "/api/jobs/upload" && request.method === "POST") {
        const formData = await request.formData();
        const file = formData.get("file");
        const shopId = String(formData.get("shop_id") || "").trim().toLowerCase();
        const customerName = String(formData.get("customer_name") || "Guest").trim();
        const customerPhone = String(formData.get("customer_phone") || "").trim();
        const pages = parseInt(String(formData.get("pages") || "1"), 10) || 1;
        const copies = parseInt(String(formData.get("copies") || "1"), 10) || 1;
        const colorMode = String(formData.get("color_mode") || "bw") === "color" ? "color" : "bw";
        const paperSize = String(formData.get("paper_size") || "A4");
        const orientation = String(formData.get("orientation") || "portrait");
        const isCard = parseInt(String(formData.get("is_card") || "0"), 10) === 1 ? 1 : 0;
        const cardLayout = String(formData.get("card_layout") || "");
        const totalPrice = parseFloat(String(formData.get("total_price") || "0")) || 0;
        const clientSessionId = String(formData.get("client_session_id") || "");
        if (!file || !shopId) {
          return jsonResponse({ error: "file and shop_id are required" }, 400, origin);
        }
        const jobId = `job_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
        const safeOriginalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const r2Key = `${shopId}/${jobId}_${safeOriginalName}`;
        const rawRetention = Number(formData.get("retention_minutes") || 30);
        const retentionMinutes = Math.min(720, Math.max(5, Number.isFinite(rawRetention) ? rawRetention : 30));
        const expiresAt = new Date(Date.now() + retentionMinutes * 6e4).toISOString();
        const fileBuffer = await file.arrayBuffer();
        await env.BUCKET.put(r2Key, fileBuffer, {
          httpMetadata: {
            contentType: file.type || "application/pdf",
            contentDisposition: `inline; filename="${safeOriginalName}"`
          },
          customMetadata: {
            shopId,
            jobId,
            customerName,
            expiresAt
          }
        });
        await env.DB.prepare(
          `INSERT INTO print_jobs (
             id, shop_id, customer_name, customer_phone, file_key, file_name, file_size,
             content_type, pages, copies, color_mode, paper_size, orientation, is_card,
             card_layout, total_price, payment_status, status, client_session_id
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', 'pending', ?)`
        ).bind(
          jobId,
          shopId,
          customerName,
          customerPhone,
          r2Key,
          file.name,
          fileBuffer.byteLength,
          file.type || "application/pdf",
          pages,
          copies,
          colorMode,
          paperSize,
          orientation,
          isCard,
          cardLayout,
          totalPrice,
          clientSessionId
        ).run();
        const scanIncrement = isCard === 1 ? 1 : 0;
        const printIncrement = isCard === 1 ? 0 : 1;
        const pagesTotal = pages * copies;
        await env.DB.prepare(
          `INSERT INTO shop_analytics (shop_id, total_prints, total_pages_printed, total_scans, total_revenue, last_order_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(shop_id) DO UPDATE SET
             total_prints = total_prints + ?,
             total_pages_printed = total_pages_printed + ?,
             total_scans = total_scans + ?,
             total_revenue = total_revenue + ?,
             last_order_at = datetime('now')`
        ).bind(
          shopId,
          printIncrement,
          pagesTotal,
          scanIncrement,
          totalPrice,
          printIncrement,
          pagesTotal,
          scanIncrement,
          totalPrice
        ).run();
        return jsonResponse(
          {
            ok: true,
            job_id: jobId,
            file_key: r2Key,
            message: "Order uploaded successfully to PurgePrint cloud queue"
          },
          201,
          origin
        );
      }
      const shopJobsMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)$/);
      if (shopJobsMatch && request.method === "GET") {
        const session = await requireShopSession(request, url, secret);
        if (!session) return jsonResponse({ error: "Unauthorized: Google Sign-In required" }, 401, origin);
        const shopId = shopJobsMatch[1].toLowerCase();
        if (!await canAccessShop(env, shopId, session.email, superAdminEmail)) {
          return jsonResponse({ error: "Forbidden: Shop belongs to another Google account" }, 403, origin);
        }
        const statusFilter = url.searchParams.get("status") || "pending";
        let query = `SELECT * FROM print_jobs WHERE shop_id = ?`;
        const params = [shopId];
        if (statusFilter !== "all") {
          query += ` AND status = ?`;
          params.push(statusFilter);
        }
        query += ` ORDER BY created_at DESC LIMIT 100`;
        const stmt = env.DB.prepare(query);
        const { results } = await stmt.bind(...params).all();
        return jsonResponse({ ok: true, jobs: results }, 200, origin);
      }
      const downloadMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)\/download$/);
      if (downloadMatch && request.method === "GET") {
        const session = await requireShopSession(request, url, secret);
        if (!session) return jsonResponse({ error: "Unauthorized: Google Sign-In required" }, 401, origin);
        const jobId = downloadMatch[1];
        const job = await env.DB.prepare(`SELECT * FROM print_jobs WHERE id = ?`).bind(jobId).first();
        if (!job) return jsonResponse({ error: "Job not found" }, 404, origin);
        if (!await canAccessShop(env, job.shop_id, session.email, superAdminEmail)) {
          return jsonResponse({ error: "Forbidden: Access denied" }, 403, origin);
        }
        const object = await env.BUCKET.get(job.file_key);
        if (!object) return jsonResponse({ error: "File expired or deleted" }, 404, origin);
        const expiresAtStr = object.customMetadata?.expiresAt;
        if (expiresAtStr && Date.now() > Date.parse(expiresAtStr)) {
          await env.BUCKET.delete(job.file_key).catch(() => {
          });
          await env.DB.prepare(`DELETE FROM print_jobs WHERE id = ?`).bind(jobId).run().catch(() => {
          });
          return jsonResponse({ error: "File expired and deleted" }, 404, origin);
        }
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        const isPdf = job.file_name.toLowerCase().endsWith(".pdf") || (job.content_type || "").toLowerCase().includes("pdf");
        if (isPdf) {
          headers.set("Content-Type", "application/pdf");
        } else if (!headers.get("Content-Type")) {
          headers.set("Content-Type", job.content_type || "application/octet-stream");
        }
        headers.set("etag", object.httpEtag);
        headers.set("Content-Disposition", `inline; filename="${job.file_name}"`);
        headers.set("Access-Control-Allow-Origin", origin || "*");
        headers.set("X-Content-Type-Options", "nosniff");
        return new Response(object.body, { headers });
      }
      const statusUpdateMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)\/status$/);
      if (statusUpdateMatch && request.method === "POST") {
        const session = await requireShopSession(request, url, secret);
        if (!session) return jsonResponse({ error: "Unauthorized: Google Sign-In required" }, 401, origin);
        const jobId = statusUpdateMatch[1];
        const body = await request.json();
        const newStatus = body.status === "printed" ? "printed" : "rejected";
        const job = await env.DB.prepare(`SELECT * FROM print_jobs WHERE id = ?`).bind(jobId).first();
        if (!job) return jsonResponse({ error: "Job not found" }, 404, origin);
        if (!await canAccessShop(env, job.shop_id, session.email, superAdminEmail)) {
          return jsonResponse({ error: "Forbidden: Access denied" }, 403, origin);
        }
        await env.DB.prepare(
          `UPDATE print_jobs SET status = ?, printed_at = datetime('now') WHERE id = ?`
        ).bind(newStatus, jobId).run();
        let fileDeleted = false;
        if (newStatus === "rejected") {
          try {
            await env.BUCKET.delete(job.file_key);
            await env.DB.prepare(`DELETE FROM print_jobs WHERE id = ?`).bind(jobId).run();
            fileDeleted = true;
          } catch (e) {
            console.warn(`R2/D1 delete warning for ${job.file_key}:`, e);
          }
        }
        return jsonResponse({ ok: true, job_id: jobId, status: newStatus, file_deleted: fileDeleted }, 200, origin);
      }
      if (url.pathname === "/api/jobs/reject-all" && request.method === "POST") {
        const session = await requireShopSession(request, url, secret);
        if (!session) return jsonResponse({ error: "Unauthorized: Google Sign-In required" }, 401, origin);
        const body = await request.json();
        const shopId = (body.shop_id || "").toLowerCase();
        if (!shopId) return jsonResponse({ error: "shop_id required" }, 400, origin);
        if (!await canAccessShop(env, shopId, session.email, superAdminEmail)) {
          return jsonResponse({ error: "Forbidden: Access denied" }, 403, origin);
        }
        const { results } = await env.DB.prepare(
          `SELECT id, file_key FROM print_jobs WHERE shop_id = ? AND status = 'pending'`
        ).bind(shopId).all();
        await env.DB.prepare(
          `UPDATE print_jobs SET status = 'rejected' WHERE shop_id = ? AND status = 'pending'`
        ).bind(shopId).run();
        if (results && results.length > 0) {
          ctx.waitUntil(
            Promise.all(results.map((r) => env.BUCKET.delete(r.file_key).catch(() => {
            })))
          );
        }
        return jsonResponse({ ok: true, rejected_count: results ? results.length : 0 }, 200, origin);
      }
      if (url.pathname === "/api/admin/login" && request.method === "POST") {
        const body = await request.json();
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";
        if (email !== superAdminEmail) {
          return jsonResponse({ ok: false, error: "Unauthorized: Access restricted to platform super admin" }, 403, origin);
        }
        const validPassword = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS;
        if (password !== validPassword) {
          return jsonResponse({ ok: false, error: "Invalid admin credentials" }, 401, origin);
        }
        const token = await signJwt(
          {
            email: superAdminEmail,
            role: "super_admin",
            exp: Math.floor(Date.now() / 1e3) + 86400
          },
          secret
        );
        return jsonResponse(
          {
            ok: true,
            token,
            admin: {
              email: superAdminEmail,
              role: "super_admin"
            }
          },
          200,
          origin
        );
      }
      if (url.pathname === "/api/admin/notice" && request.method === "POST") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        const session = await verifyJwt(token, secret);
        if (!session || session.email?.toLowerCase() !== superAdminEmail) {
          return jsonResponse({ error: "Unauthorized: Valid admin token required" }, 401, origin);
        }
        try {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS platform_notices (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              target_shop_id TEXT,
              message TEXT NOT NULL,
              active INTEGER DEFAULT 1,
              created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )`
          ).run();
          const body = await request.json();
          const msg = (body.message || "").trim();
          const target = body.target_shop_id ? body.target_shop_id.trim().toLowerCase() : null;
          if (target) {
            await env.DB.prepare(`UPDATE platform_notices SET active = 0 WHERE target_shop_id = ?`).bind(target).run();
          } else {
            await env.DB.prepare(`UPDATE platform_notices SET active = 0 WHERE target_shop_id IS NULL`).run();
          }
          if (msg) {
            await env.DB.prepare(`INSERT INTO platform_notices (target_shop_id, message, active) VALUES (?, ?, 1)`).bind(target, msg).run();
          }
          return jsonResponse({ ok: true, target_shop_id: target, message: msg }, 200, origin);
        } catch (err) {
          return jsonResponse({ error: err instanceof Error ? err.message : "Failed to save notice" }, 500, origin);
        }
      }
      if (url.pathname === "/api/admin/notices" && request.method === "GET") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        const session = await verifyJwt(token, secret);
        if (!session || session.email?.toLowerCase() !== superAdminEmail) {
          return jsonResponse({ error: "Unauthorized: Valid admin token required" }, 401, origin);
        }
        try {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS platform_notices (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              target_shop_id TEXT,
              message TEXT NOT NULL,
              active INTEGER DEFAULT 1,
              created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )`
          ).run();
          const { results } = await env.DB.prepare(
            `SELECT id, target_shop_id, message, active, created_at FROM platform_notices ORDER BY id DESC LIMIT 30`
          ).all();
          return jsonResponse({ ok: true, notices: results || [] }, 200, origin);
        } catch {
          return jsonResponse({ ok: true, notices: [] }, 200, origin);
        }
      }
      if (url.pathname === "/api/shops/notice" && request.method === "GET") {
        try {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS platform_notices (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              target_shop_id TEXT,
              message TEXT NOT NULL,
              active INTEGER DEFAULT 1,
              created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )`
          ).run();
          const sid = (url.searchParams.get("shop_id") || "").trim().toLowerCase();
          const row = sid ? await env.DB.prepare(
            `SELECT id, target_shop_id, message, created_at FROM platform_notices
                 WHERE active = 1 AND (target_shop_id = ? OR target_shop_id IS NULL)
                 ORDER BY CASE WHEN target_shop_id IS NOT NULL THEN 0 ELSE 1 END, id DESC LIMIT 1`
          ).bind(sid).first() : await env.DB.prepare(
            `SELECT id, target_shop_id, message, created_at FROM platform_notices
                 WHERE active = 1 AND target_shop_id IS NULL
                 ORDER BY id DESC LIMIT 1`
          ).first();
          return jsonResponse({ ok: true, notice: row || null }, 200, origin);
        } catch {
          return jsonResponse({ ok: true, notice: null }, 200, origin);
        }
      }
      if (url.pathname === "/api/admin/analytics" && request.method === "GET") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        const session = await verifyJwt(token, secret);
        if (!session || session.email?.toLowerCase() !== superAdminEmail) {
          return jsonResponse({ error: "Unauthorized: Valid admin token required" }, 401, origin);
        }
        const shopsCount = await env.DB.prepare(`SELECT count(*) as count FROM shops`).first();
        const globalStats = await env.DB.prepare(
          `SELECT
             COALESCE(SUM(total_prints), 0) as total_prints,
             COALESCE(SUM(total_pages_printed), 0) as total_pages,
             COALESCE(SUM(total_scans), 0) as total_scans,
             COALESCE(SUM(total_revenue), 0) as total_revenue
           FROM shop_analytics`
        ).first();
        const now = Date.now();
        const { results: shopsList } = await env.DB.prepare(
          `SELECT
             s.shop_id,
             s.shop_name,
             s.owner_name,
             s.owner_email,
             s.status,
             s.last_active_at,
             s.created_at,
             COALESCE(a.total_prints, 0) as prints_count,
             COALESCE(a.total_scans, 0) as scans_count,
             COALESCE(a.total_revenue, 0) as revenue_amount,
             (SELECT count(*) FROM print_jobs pj WHERE pj.shop_id = s.shop_id AND pj.status = 'pending') as pending_jobs
           FROM shops s
           LEFT JOIN shop_analytics a ON s.shop_id = a.shop_id
           ORDER BY s.created_at DESC`
        ).all();
        const formattedShops = (shopsList || []).map((s) => {
          const lastActive = Number(s.last_active_at) || 0;
          const isLive = lastActive > 0 && now - lastActive <= 9e4;
          return {
            ...s,
            is_live: isLive
          };
        });
        const { results: recentJobs } = await env.DB.prepare(
          `SELECT id, shop_id, customer_name, file_name, pages, copies, color_mode, is_card, total_price, status, created_at
           FROM print_jobs
           ORDER BY created_at DESC
           LIMIT 50`
        ).all();
        return jsonResponse(
          {
            ok: true,
            summary: {
              total_shops: shopsCount?.count || 0,
              total_prints: globalStats?.total_prints || 0,
              total_pages: globalStats?.total_pages || 0,
              total_scans: globalStats?.total_scans || 0,
              total_revenue: globalStats?.total_revenue || 0
            },
            shops: formattedShops,
            recent_activity: recentJobs || [],
            generated_at: (/* @__PURE__ */ new Date()).toISOString()
          },
          200,
          origin
        );
      }
      return jsonResponse({ error: "Endpoint not found" }, 404, origin);
    } catch (err) {
      console.error("Worker API error:", err);
      return jsonResponse(
        { error: "Internal Server Error", message: err instanceof Error ? err.message : String(err) },
        500,
        origin
      );
    }
  }
};

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-YCPB7J/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-YCPB7J/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
