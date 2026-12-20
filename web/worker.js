import SYSTEM_PROMPT from "atlas.system.txt";

// Petit serveur de test pour parler à Atlas IA depuis un navigateur.
// La clé OpenAI est lue dans le secret du site (env.OPENAI_API_KEY).
// Elle n'est jamais envoyée au navigateur.
//
// `atlas.system.txt` est généré par `python3 scripts/build_web.py` à partir de
// `prompts/atlas.system.md`. Il n'est pas versionné : le prompt système n'a
// qu'une seule source.

const DEFAULT_MODEL = "gpt-4o-mini";
const MAX_MESSAGES = 20;
const MAX_CHARS = 4000;

// Limite simple par adresse IP : RATE_LIMIT_MAX requêtes par fenêtre de
// RATE_LIMIT_WINDOW_MS. Le compteur est dans la base D1 (liaison RATE_DB) pour
// être partagé entre les instances du Worker. Si la base manque ou échoue, un
// compteur en mémoire sert de secours (par instance).
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const memoryHits = new Map(); // ip -> { count, resetAt }
let schemaReady = false;

async function rateLimit(ip, env, ctx) {
  const db = env.RATE_DB;
  if (db) {
    try {
      if (!schemaReady) {
        await db
          .prepare(
            "CREATE TABLE IF NOT EXISTS rate_limits (ip TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)",
          )
          .run();
        schemaReady = true;
      }
      const now = Date.now();
      const row = await db
        .prepare(
          `INSERT INTO rate_limits (ip, count, reset_at) VALUES (?1, 1, ?2)
           ON CONFLICT(ip) DO UPDATE SET
             count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
             reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
           RETURNING count, reset_at`,
        )
        .bind(ip, now + RATE_LIMIT_WINDOW_MS, now)
        .first();

      if (Math.random() < 0.02) {
        const cleanup = db
          .prepare("DELETE FROM rate_limits WHERE reset_at < ?")
          .bind(now - RATE_LIMIT_WINDOW_MS)
          .run()
          .catch(() => {});
        if (ctx && ctx.waitUntil) ctx.waitUntil(cleanup);
      }

      const count = typeof row?.count === "number" ? row.count : 1;
      const resetAt = typeof row?.reset_at === "number" ? row.reset_at : now + RATE_LIMIT_WINDOW_MS;
      if (count > RATE_LIMIT_MAX) {
        return { retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)), remaining: 0 };
      }
      return { retryAfter: 0, remaining: RATE_LIMIT_MAX - count };
    } catch {
      // Base indisponible : on utilise le compteur en mémoire.
    }
  }
  return rateLimitMemory(ip);
}

function rateLimitMemory(ip) {
  const now = Date.now();
  if (memoryHits.size > 5000) {
    for (const [key, entry] of memoryHits) {
      if (now >= entry.resetAt) memoryHits.delete(key);
    }
  }
  const entry = memoryHits.get(ip);
  if (entry && now < entry.resetAt) {
    if (entry.count >= RATE_LIMIT_MAX) {
      return {
        retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        remaining: 0,
      };
    }
    entry.count += 1;
    return { retryAfter: 0, remaining: RATE_LIMIT_MAX - entry.count };
  }
  memoryHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  return { retryAfter: 0, remaining: RATE_LIMIT_MAX - 1 };
}

function clientIp(request) {
  const cf = request.headers.get("CF-Connecting-IP");
  if (cf) return cf.trim();
  const forwarded = request.headers.get("X-Forwarded-For");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return json({ error: "Méthode non autorisée." }, 405);
      }
      const limit = await rateLimit(clientIp(request), env, ctx);
      const rateHeaders = {
        "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
        "X-RateLimit-Remaining": String(limit.remaining),
      };
      if (limit.retryAfter > 0) {
        return json(
          { error: `Trop de requêtes. Réessayez dans ${limit.retryAfter} seconde(s).` },
          429,
          { ...rateHeaders, "Retry-After": String(limit.retryAfter) },
        );
      }
      return chat(request, env, rateHeaders);
    }
    return env.ASSETS.fetch(request);
  },
};

async function chat(request, env, rateHeaders = {}) {
  if (!env.OPENAI_API_KEY) {
    return json(
      { error: "La clé OpenAI n'est pas configurée. Ajoutez le secret OPENAI_API_KEY dans Sites → Secrets." },
      500,
      rateHeaders,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400, rateHeaders);
  }

  const history = Array.isArray(body.messages) ? body.messages : [];
  const messages = [{ role: "system", content: SYSTEM_PROMPT }];
  for (const item of history.slice(-MAX_MESSAGES)) {
    if (
      item &&
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string" &&
      item.content.trim()
    ) {
      messages.push({ role: item.role, content: item.content.slice(0, MAX_CHARS) });
    }
  }
  if (messages.length === 1) {
    return json({ error: "Message vide." }, 400, rateHeaders);
  }

  let upstream;
  try {
    upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL || DEFAULT_MODEL,
        messages,
      }),
    });
  } catch {
    return json({ error: "Impossible de joindre l'API OpenAI." }, 502, rateHeaders);
  }

  if (!upstream.ok) {
    let detail = "Erreur de l'API OpenAI.";
    try {
      const data = await upstream.json();
      if (data?.error?.message) detail = data.error.message;
    } catch {
      // On garde le message générique.
    }
    return json({ error: detail }, upstream.status === 401 ? 401 : 502, rateHeaders);
  }

  const data = await upstream.json();
  const reply = data?.choices?.[0]?.message?.content ?? "";
  return json({ reply }, 200, rateHeaders);
}

function json(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}
