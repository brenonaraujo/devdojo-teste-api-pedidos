// Load: ramp to 150 req/s, hold, short spike. Mix of reads and writes.
import http from "k6/http";
import { check } from "k6";

const BASE = __ENV.BASE_URL;
const RPS = Number(__ENV.TARGET_RPS || 150);
const json = { headers: { "Content-Type": "application/json" }, timeout: "5s" };

export const options = {
  discardResponseBodies: false,
  scenarios: {
    carga: {
      executor: "ramping-arrival-rate", startRate: 10, timeUnit: "1s", preAllocatedVUs: 50, maxVUs: 300,
      stages: [{ duration: "10s", target: RPS }, { duration: "30s", target: RPS }, { duration: "10s", target: RPS * 2 }, { duration: "5s", target: RPS }],
    },
  },
  thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<300"] },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
};

export function setup() {
  const ids = [];
  for (let i = 0; i < 50; i++) {
    const r = http.post(`${BASE}/pedidos`, JSON.stringify({ cliente: `c${i % 10}`, itens: [{ produto: "p", quantidade: 1, preco: 10 + i }] }), json);
    if (r.status === 201) ids.push(r.json("id"));
  }
  return { ids };
}

export default function (data) {
  const x = Math.random();
  if (x < 0.7 && data.ids.length) {
    const r = http.get(`${BASE}/pedidos/${data.ids[Math.floor(Math.random() * data.ids.length)]}`, { tags: { rota: "GET /pedidos/:id" } });
    check(r, { "leitura 200": (res) => res.status === 200 });
  } else if (x < 0.9) {
    const r = http.post(`${BASE}/pedidos`, JSON.stringify({ cliente: `c${Math.floor(Math.random() * 10)}`, itens: [{ produto: "p", quantidade: 1 + Math.floor(Math.random() * 3), preco: 25 }] }), { ...json, tags: { rota: "POST /pedidos" } });
    check(r, { "criação 201": (res) => res.status === 201 });
  } else {
    const r = http.get(`${BASE}/pedidos?cliente=c${Math.floor(Math.random() * 10)}`, { tags: { rota: "GET /pedidos?cliente" } });
    check(r, { "lista 200": (res) => res.status === 200 });
  }
}
