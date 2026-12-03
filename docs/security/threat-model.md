# ArkLoom Web threat model

Reviewed on 3 December 2026. Owner and maintainer: Yinon Coscas. Release level: S2.

## System and trust boundaries

1. GitHub hosts the website source. The default branch and required checks control changes to the public build. A separate production job receives the account-scoped Cloudflare token after the gate and locked build pass.
2. Cloudflare Workers Static Assets serves generated HTML, fonts, images, original public PDF and scripts. The only executable public endpoint is same-origin `POST /api/events`. Analytics Engine is write-only from the Worker.
3. About sends contact details directly to Formspree. The receiving mailbox and provider configuration are private. Donation navigation hands off to the founder's approved Buy Me a Coffee page.
4. Cloudflare Web Analytics measures page traffic. A future integration reads account analytics with separately stored read-only credentials. Public beacon identifiers are distinct from administration tokens.

## Threats and mitigations

| Scenario | Implemented control and verification |
| --- | --- |
| Unreviewed or compromised code reaches production | Pinned GitHub Actions, read-only workflow defaults, locked dependencies, secret scanning, SAST, Dependabot and separate build/deploy jobs. The deploy job queries the active branch rule before loading the Cloudflare token. Production requires verified enforcement and a deliberate failure canary. |
| Accidental publication of private data or source control | Builder packages only intended asset types under the public assets tree and generated paths. Symlinks, hidden assets and unexpected extensions fail the build. Post-deploy smoke checks require genuine 404s for source, config and internal docs. Review public screenshots and PDF for embedded material before promotion. |
| XSS, framing or unsafe navigation | Fixed template structure, escaped release text and a GitHub Release URL allowlist, CSP with the exact bootstrap hash, explicit script/connect/form destinations, no frame embedding, nosniff and no arbitrary redirect endpoint. Allow inline styles for existing visual components. |
| Drive-by submission or poisoning of interaction metrics | Exact POST route and production origin, same-origin browser signal where present, JSON only, server-enforced 768-byte maximum, fixed events/pages/products/placements, shared per-colo throttle and no redirects or user content. Tests cover rejections and stored columns. Distributed bots can still bias aggregates. |
| Contact spam, delivery failure or private mailbox disclosure | Direct provider form with browser validation, honeypot and provider-managed challenge. No mailbox value in client assets. Receipt needs a human inbox check from the final public hostname. Formspree Free quota limits availability. |
| Credential exposure or excessive access | Separate deploy and analytics-read tokens, both scoped to the account and stored outside Git. Credentialed steps are limited to the protected deploy job: read-only account and release checks, CLI publication and guarded recovery. GitHub confirms the deployment secret exists in the protected production environment. The founder confirmed Workers Scripts Edit and a 90-day expiry. Live token authorization and the separate analytics credential still require verification. |
| Availability or analytics failure | Static assets bypass Worker execution on regular page routes. Interaction sends are best effort. CI skips deployment after build/gate failures. After a bad public version, roll back to a verified previous version or disable the first version's public route if necessary. |

First public release requires recorded pre-deployment enforcement and post-deployment smoke, analytics and inbox evidence. See the [handoff](../IMPLEMENTATION_HANDOFF.md#deployment-readiness-checklist) and [rollback runbook](../../README.md#production-launch).
