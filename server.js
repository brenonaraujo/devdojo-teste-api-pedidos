// Reference solution for "API de pedidos" (Node + PostgreSQL, no framework).
import http from "node:http";
import { randomUUID } from "node:crypto";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL ?? 20) });
const STATUS = new Set(["criado", "pago", "cancelado"]);

async function migrate() {
  for (let i = 0; i < 60; i++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS pedidos (
        id text PRIMARY KEY, cliente text NOT NULL, itens jsonb NOT NULL, total numeric NOT NULL,
        status text NOT NULL, criado_em timestamptz NOT NULL DEFAULT now())`);
      await pool.query("CREATE INDEX IF NOT EXISTS pedidos_cliente_idx ON pedidos (cliente)");
      return;
    } catch { await new Promise((r) => setTimeout(r, 1000)); }
  }
  throw new Error("banco indisponível");
}

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body === undefined ? "" : JSON.stringify(body));
};
const row = (r) => ({ id: r.id, cliente: r.cliente, itens: r.itens, total: Number(r.total), status: r.status });
const readJson = (req) => new Promise((resolve) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { resolve(JSON.parse(b || "{}")); } catch { resolve(null); } });
});
const validItens = (itens) => Array.isArray(itens) && itens.length > 0 && itens.every((i) => i && typeof i.produto === "string" && i.produto && Number.isInteger(i.quantidade) && i.quantidade > 0 && typeof i.preco === "number" && i.preco >= 0);

let ready = false;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.split("/").filter(Boolean);
  try {
    if (url.pathname === "/health") return send(res, ready ? 200 : 503, { ok: ready });
    if (parts[0] !== "pedidos") return send(res, 404, { erro: "não encontrado" });
    if (parts.length === 1 && req.method === "POST") {
      const b = await readJson(req);
      if (!b || typeof b.cliente !== "string" || !b.cliente.trim() || !validItens(b.itens)) return send(res, 400, { erro: "cliente e itens são obrigatórios" });
      const total = b.itens.reduce((a, i) => a + i.quantidade * i.preco, 0);
      const r = await pool.query("INSERT INTO pedidos (id, cliente, itens, total, status) VALUES ($1,$2,$3,$4,'criado') RETURNING *", [randomUUID(), b.cliente.trim(), JSON.stringify(b.itens), total]);
      return send(res, 201, row(r.rows[0]));
    }
    if (parts.length === 1 && req.method === "GET") {
      const cliente = url.searchParams.get("cliente");
      const r = cliente ? await pool.query("SELECT * FROM pedidos WHERE cliente = $1 ORDER BY criado_em DESC LIMIT 100", [cliente]) : await pool.query("SELECT * FROM pedidos ORDER BY criado_em DESC LIMIT 100");
      return send(res, 200, r.rows.map(row));
    }
    const id = parts[1];
    if (parts.length === 2 && req.method === "GET") {
      const r = await pool.query("SELECT * FROM pedidos WHERE id = $1", [id]);
      return r.rows[0] ? send(res, 200, row(r.rows[0])) : send(res, 404, { erro: "pedido não existe" });
    }
    if (parts.length === 2 && req.method === "PATCH") {
      const b = await readJson(req);
      if (!b || !STATUS.has(b.status)) return send(res, 400, { erro: "status inválido" });
      const r = await pool.query("UPDATE pedidos SET status = $2 WHERE id = $1 RETURNING *", [id, b.status]);
      return r.rows[0] ? send(res, 200, row(r.rows[0])) : send(res, 404, { erro: "pedido não existe" });
    }
    if (parts.length === 2 && req.method === "DELETE") {
      const r = await pool.query("DELETE FROM pedidos WHERE id = $1", [id]);
      return r.rowCount ? send(res, 204) : send(res, 404, { erro: "pedido não existe" });
    }
    return send(res, 405, { erro: "método não suportado" });
  } catch (e) {
    console.error(e);
    return send(res, 500, { erro: "erro interno" });
  }
});

server.listen(Number(process.env.PORT ?? 8080), () => console.log("api de pedidos ouvindo"));
migrate().then(() => { ready = true; }, (e) => { console.error(e); process.exit(1); });
