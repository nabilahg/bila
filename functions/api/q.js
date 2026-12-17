// functions/api/q.js
// Butuh: KV binding bernama DB, dan secret/env var bernama ADMIN_KEY

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

const isAdmin = (request, env) => {
  const k = request.headers.get("x-key") || "";
  return !!env.ADMIN_KEY && k === env.ADMIN_KEY;
};

async function readAll(env) {
  const raw = await env.DB.get("items");
  return raw ? JSON.parse(raw) : [];
}

async function writeAll(env, items) {
  await env.DB.put("items", JSON.stringify(items));
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "KV binding DB belum di-set" }, 500);
  const items = await readAll(env);
  const list = isAdmin(request, env) ? items : items.filter((i) => i.a);
  return json(list.sort((a, b) => b.t - a.t));
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "KV binding DB belum di-set" }, 500);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad json" }, 400); }
  const q = String(body.q || "").trim().slice(0, 300);
  const name = String(body.name || "").trim().slice(0, 30);
  if (!q) return json({ error: "empty" }, 400);

  const items = await readAll(env);
  items.push({ id: crypto.randomUUID(), name, q, a: "", t: Date.now() });
  await writeAll(env, items);
  return json({ ok: true });
}

export async function onRequestPut({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  const { id, a } = await request.json();
  const items = await readAll(env);
  const it = items.find((i) => i.id === id);
  if (!it) return json({ error: "not found" }, 404);
  it.a = String(a || "").trim().slice(0, 2000);
  await writeAll(env, items);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  const { id } = await request.json();
  const items = (await readAll(env)).filter((i) => i.id !== id);
  await writeAll(env, items);
  return json({ ok: true });
}
