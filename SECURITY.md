# Security Policy

## Reporting

Report suspected vulnerabilities privately to [rostivo@atomicmail.io](mailto:rostivo@atomicmail.io). Do not open a public issue for an exploitable vulnerability. We aim to acknowledge reports within 48 hours and provide a status update within seven days. Please include affected versions or commits, reproduction steps, and impact. Good-faith research is welcome; we will credit reporters with their permission.

## Scope

In scope: this repository’s API, web application, score and draft logic, database access, smart contracts, deployment configuration, and security-sensitive documentation. Third-party venue infrastructure, wallets, Robinhood Chain, Lighter, and USDG issuer controls are outside Rostivo’s control; report issues to their maintainers as well.

Likely attack surfaces include:

- Incorrect score calculations, feed manipulation, or invalid Merkle roots.
- Draft lock/reveal and league membership authorization.
- Prize escrow, claim replay, and access control in contracts.
- API authorization, input validation, and database injection.
- Tap-in signing, stale alerts, key exposure, and unsafe order sizing.

No production contracts are deployed by this scaffold. Add deployed addresses here after deployment and independent review.
