// Contract checks. BASE_URL points at the student's entrypoint service.
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL;
const HEALTH = __ENV.HEALTH_PATH || "/health";
const json = { headers: { "Content-Type": "application/json" } };

export const options = { vus: 1, iterations: 1, setupTimeout: "120s", thresholds: { checks: ["rate==1"] } };

export function setup() {
  for (let i = 0; i < 90; i++) {
    const r = http.get(`${BASE}${HEALTH}`, { timeout: "2s" });
    if (r.status === 200) return { ready: true };
    sleep(1);
  }
  return { ready: false };
}

export default function (data) {
  if (!check(data, { "serviço respondeu /health em até 90 s": (d) => d.ready })) return;
  const body = { cliente: "ana", itens: [{ produto: "teclado", quantidade: 2, preco: 150 }, { produto: "mouse", quantidade: 1, preco: 80 }] };
  const created = http.post(`${BASE}/pedidos`, JSON.stringify(body), json);
  const ok = check(created, {
    "POST /pedidos devolve 201": (r) => r.status === 201,
    "POST /pedidos devolve id": (r) => !!r.json("id"),
    "POST /pedidos calcula o total (380)": (r) => Number(r.json("total")) === 380,
    "POST /pedidos começa com status criado": (r) => r.json("status") === "criado",
  });
  if (!ok) return;
  const id = created.json("id");
  check(http.get(`${BASE}/pedidos/${id}`), { "GET /pedidos/:id devolve o pedido": (r) => r.status === 200 && r.json("id") === id });
  check(http.get(`${BASE}/pedidos?cliente=ana`), { "GET /pedidos?cliente= lista do cliente": (r) => r.status === 200 && Array.isArray(r.json()) && r.json().some((p) => p.id === id) });
  check(http.post(`${BASE}/pedidos`, JSON.stringify({ cliente: "", itens: [] }), json), { "POST inválido devolve 400": (r) => r.status === 400 });
  check(http.patch(`${BASE}/pedidos/${id}`, JSON.stringify({ status: "pago" }), json), { "PATCH muda o status para pago": (r) => r.status === 200 && r.json("status") === "pago" });
  check(http.patch(`${BASE}/pedidos/${id}`, JSON.stringify({ status: "voando" }), json), { "PATCH com status inválido devolve 400": (r) => r.status === 400 });
  check(http.del(`${BASE}/pedidos/${id}`), { "DELETE devolve 204": (r) => r.status === 204 });
  check(http.get(`${BASE}/pedidos/${id}`), { "GET depois do DELETE devolve 404": (r) => r.status === 404 });
  check(http.get(`${BASE}/pedidos/nao-existe-123`), { "GET de pedido inexistente devolve 404": (r) => r.status === 404 });
}
