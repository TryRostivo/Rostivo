# Rostivo

![CI](https://github.com/TryRostivo/Rostivo/actions/workflows/ci.yml/badge.svg)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-1.x-000000?logo=bun&logoColor=white)
![React + Vite](https://img.shields.io/badge/React%20%2B%20Vite-19%20%2F%206-646CFF?logo=vite&logoColor=white)
![Robinhood Chain](https://img.shields.io/badge/Robinhood%20Chain-mainnet-ccff66)

Rostivo is a proposed weekly fantasy league where players draft five real trader accounts from Lighter’s public perps venue on Robinhood Chain. Trader performance determines team scores. Optional Tap-in alerts can prefill a trade for the player’s own account; each order requires the player’s confirmation. This repository is an initial scaffold, not a live or audited product.

## Product outline

| Area | Planned behavior |
| --- | --- |
| Weekly league | Pick Five salary-cap drafts, private snake drafts, and head-to-head matches |
| Scoring | Trader PnL, drawdown, liquidations, and consistency from public venue data |
| Settlement | Five independent attesters, a 3-of-5 score-root quorum, public recomputation, and a challenge window |
| Tap-in | Device-signed, player-confirmed orders on a player-owned venue account |
| Prizes | USDG prizes claimed from on-chain league escrow (not scaffolded yet) |

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/` | Rostivo React frontend, landing page, dashboard, and local league interactions |
| `public/` | Frontend media, fonts, model, and third-party notices |
| `backend/` | Bun, Express, PostgreSQL API and migrations |
| `contracts/` | Foundry contracts for Robinhood Chain mainnet |
| `technical-docs/` | Product and implementation specifications |

## Getting started

Requirements: Bun 1.x, PostgreSQL 16+, and Foundry for contract work.

```sh
cp .env.example .env
cp backend/.env.example backend/.env
cp contracts/.env.example contracts/.env
bun install
cd backend && bun install
```

Create a local PostgreSQL database named `rostivo`, then start the frontend and API in separate terminals:

```sh
bun run dev
cd backend && bun run dev
```

Run frontend checks:

```sh
bun run check
bun run test
bun run build
```

Run backend and contract checks:

```sh
cd backend && bun run check && bun test
cd contracts && forge test
```

The contract config points to Robinhood Chain mainnet (chain ID `4663`). The public RPC is rate limited; use a dedicated provider for production. Never place a real private key in a committed file.

## Deployment and CI

CI builds the TanStack frontend, type-checks and tests the API against PostgreSQL, and runs the Foundry suite. Main-branch pushes build and publish the API image to GHCR, then trigger optional Render and Vercel deploy hooks. Configure `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL` as GitHub production environment secrets. Vercel can also deploy directly from the connected repository.

The Render service should use the backend Dockerfile and set `DATABASE_URL` and `PGSSL=true` for managed PostgreSQL. The API has no CORS middleware. Before browser fetches target the Render hostname, route them through a same-origin Vercel proxy; direct cross-origin browser requests are blocked by browser policy without CORS response headers.

## Roadmap

1. Measure public venue data availability, pool size, and signed order support before product implementation.
2. Implement ingestion, scoring, attester operations, and dispute recomputation.
3. Implement league drafts and USDG escrow after the product and security reviews.
4. Run invite-only seasons before public launch; enable Tap-in only after device signing and venue behavior are measured.

See [`technical-docs/Rostivo_Robinhood_Overview.md`](technical-docs/Rostivo_Robinhood_Overview.md) for product mechanics, proposed defaults, launch gates, and known limits.
