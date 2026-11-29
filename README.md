# API de pedidos — desafio DevDojo

Implemente o contrato abaixo e entregue este repositório na aula. A plataforma
sobe o seu `docker-compose.yml` num ambiente isolado, roda os testes de contrato
e depois um teste de carga com [k6](https://k6.io).

## Contrato

| Rota | Corpo | Resposta |
|---|---|---|
| `GET /health` | — | `200` quando pronto para receber tráfego |
| `POST /pedidos` | `{ cliente, itens: [{ produto, quantidade, preco }] }` | `201 { id, cliente, itens, total, status: "criado" }` · `400` se inválido |
| `GET /pedidos/:id` | — | `200` pedido · `404` |
| `GET /pedidos?cliente=<nome>` | — | `200` lista |
| `PATCH /pedidos/:id` | `{ status: "pago" \| "cancelado" }` | `200` · `400` status inválido · `404` |
| `DELETE /pedidos/:id` | — | `204` · depois disso `GET` devolve `404` |

## Meta de carga

150 req/s com pico de 300 req/s por 10 s: **p95 abaixo de 300 ms e menos de 1% de erros**.
Seu serviço roda com 1,5 CPU e 1,5 GB no total (somando todos os serviços do compose).

## Regras do ambiente de teste

- `devdojo.yml` na raiz diz qual serviço recebe o tráfego, em que porta e qual é o health check.
- No máximo 4 serviços. Imagens do Docker Hub ou do `ghcr.io`, ou `build` com contexto dentro do repositório.
- Não use: `privileged`, `cap_add`, `devices`, `network_mode`, `ports`, pastas do host em `volumes`, `deploy`, `secrets`.
- Sem internet durante o teste (o build tem internet para baixar dependências).

## Testar na sua máquina

```bash
docker compose up --build -d
docker run --rm -i --network host -e BASE_URL=http://localhost:8080 grafana/k6 run - < k6/functional.js
```

Para expor a porta localmente, crie um `docker-compose.override.yml` com `ports: ["8080:8080"]` (ele não é usado na avaliação).
