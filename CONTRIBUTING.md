# Contributing

Rostivo is an early scaffold. Current useful contributions are implementation of isolated API routes, venue data adapters, scoring/recompute code, and contract tests that match the product specification. Changes to the scoring formula, custody boundaries, Tap-in signing model, or prize flow need a design discussion before implementation.

## Setup

Install Bun, PostgreSQL, and Foundry. Follow the setup in the README and create local environment files from the examples. Never commit environment files, wallet keys, API credentials, or production data.

## Workflow

1. Create a branch from `main` and keep each change focused.
2. Run `bun run build`, `cd backend && bun run check && bun test`, and `cd contracts && forge test` for affected areas.
3. Open a pull request with the motivation, design notes, test results, and any migration or rollout concerns.

Report bugs with expected behavior, actual behavior, reproducible steps, and relevant logs with secrets removed. Use imperative, plain-English commit messages. For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
