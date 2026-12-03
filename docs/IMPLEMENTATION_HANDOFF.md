# ArkLoom Web implementation handoff

## Deployment readiness checklist

Cloudflare Web Analytics is a mandatory first-public-launch gate alongside the existing release and security checks. The deployment agent owns the checklist and records evidence in [ANALYTICS.md](ANALYTICS.md).

The contact form delivered a test message from local preview. The public hostname requires a separate inbox test. All six applications have no public installers.

### Browser and performance evidence

- Seventeen build and Worker checks passed in both local and synthetic production mode. The Cloudflare build and prebuilt deployment dry run passed without publishing. The Cloudflare local runtime served all 11 canonical routes, the security headers and five genuine 404s for private or missing paths. Chromium captured the intended product, navigation, support and donation events with synthetic Workers bindings and no CSP violations.
- The local S2 canary fixture exited `BLOCKED` on the deliberate failure. This checks the gate's decision logic in isolation. On the clean public repository, the official canary failed its security check, GitHub blocked the merge, and the test branch was removed. [Canary evidence](https://github.com/yinon1995/arkloom-web/actions/runs/47186849973).
- Isolated Chromium 149 and WebKit 26.5 on Linux each covered all 11 pages at 320, 390, 768, 1024 and 1440 CSS pixels. Checks covered headings, RTL, fitting the 320 px home wordmark, horizontal overflow, theme persistence, keyboard focus, desktop ruler, mobile menu, contribution-tab behavior, reduced motion, and all routes without JavaScript.
- Windows Chrome 158 and Edge 158 headless with separate temporary profiles loaded the Amira product route. Pixel 7 emulation loaded all 11 pages and verified touch navigation. Linux WebKit exercises the rendering engine. Native macOS Safari, iPhone/iPad Safari, Android hardware, assistive technology and field performance still need verification.
- Improved contrast for muted labels, ruler text, application number chips and inactive product story headings. The axe colour-contrast rule reported zero detected failures across 11 routes in both themes. Translucent and layered surfaces identified for manual review remain outside that automated result.

Three cold-cache Chromium runs per page and profile. Mobile used 390 × 844, simulated 1.6 Mbps download, 150 ms latency and 4× CPU throttling. Desktop used 1440 × 1000 without throttling. Values are medians from the asset and ruler performance pass, before the final contrast adjustment. The interaction sample is a theme-toggle event, measured with the Event Timing API. These are lab checks, not production Core Web Vitals or an INP percentile.

| Profile and route | LCP before → after | CLS before → after | Theme interaction before → after | Image transfer before → after |
| --- | --- | --- | --- | --- |
| Desktop home | 428 → 200 ms | 0 → 0 | 184 → 200 ms | 390 → 390 kB |
| Desktop KTIVA | 1,220 → 1,036 ms | 0 → 0 | 64 → 40 ms | 796 → 579 kB |
| Desktop About | 1,120 → 1,060 ms | 0 → 0 | 64 → 48 ms | 285 → 46 kB |
| Mobile home | 2,452 → 2,384 ms | .0013 → 0 | 56 → 56 ms | 378 → 378 kB |
| Mobile KTIVA | 2,336 → 2,332 ms | .0021 → .0021 | 32 → 32 ms | 356 → 93 kB |
| Mobile About | 2,440 → 1,908 ms | .0011 → .0005 | 48 → 24 ms | 285 → 46 kB |

Smaller WebP renditions reduce thumbnail transfers while retaining approved source icons and high-density alternatives. Ruler animation schedules frames during scrolling and transitions, then idles. The homepage orbit, product artwork and layout remain on their approved paths. The shipped PDF metadata lists no author or embedded JavaScript. The asset provenance and font/vendor licences are documented in the [README](../README.md#asset-provenance). A 3 December text lookup for `ArkLoom` returned no results in the [Israel Patent Office register](https://trademarks.justice.gov.il/TradeMarkSearch/TradeMarkSearch?lang=en). Formal name clearance and final asset-publication sign-off remain open.

### Provider preflight

The founder confirmed Workers Free. GitHub returned the expected production secret name, and the account variable matched the connected Cloudflare account. GitHub does not return secret values. The founder reported Workers Scripts Edit with a 90-day expiry. Actual publishing authorization must be verified inside the protected production environment.

The connector successfully queried both RUM GraphQL and unified Analytics Engine SQL. Both prelaunch reads returned zero rows. Cloudflare subsequently confirmed the account subdomain arkloom.workers.dev. The configured Worker origin is https://arkloom-web.arkloom.workers.dev. The production GitHub environment permits only main and prevents administrator bypass. Repository-managed independent review replaces human approval under the authorized solo policy. GitHub confirms the dedicated reader secret is present in analytics-readonly. Runtime verification requires the reviewed workflow on main. The public smoke test checks an actual HTTP-to-HTTPS redirect and a one-year HSTS policy. Production site configuration, runtime verification, and public traffic evidence remain pending.

### Solo-maintainer release policy

Yinon Coscas authorized independent automated review for this S2 website. GitHub manages the extended CodeQL suite outside the candidate branch. The production workflow requires successful managed analyses of its exact commit and no open main-branch CodeQL alerts before the publishing job may load the environment credential. GitHub rejected the isolated test merge in [PR 4](https://github.com/yinon1995/arkloom-web/pull/4) with HTTP 405 explicitly identifying one blocking security alert. Both canary branches were removed. Track accountability through the owner's PR and merge identity, the rulesets, the source SHA and Actions history. The release gate, PR requirement, branch restrictions and prohibition on bypass remain mandatory.

Preflight requires effective provider safeguards, scoped credentials, the independent-review proof and a rehearsed recovery procedure. Acceptance at the final public URL includes HTTPS and cache behavior, single-beacon network delivery, observed interactions, authenticated analytics queries and human confirmation of the synthetic contact email. Missing live evidence keeps launch acceptance open.

### Before the first approved production deployment

- [x] Add the threat model, dependency update automation and local/CI security gate.
- [x] Enforce and prove the required `security-gate` check on the production branch. Rulesets 28688565 and 28693479 require a PR, the GitHub Actions security gate and independent CodeQL analysis with no bypass actors.
- [ ] Verify the remaining security controls, including deployment credential scope, live TLS/headers, provider protections, alerts and recovery. Keep the release approval variable unset until the gate passes.
- [ ] Configure a dedicated ArkLoom Web Analytics site for the canonical production hostname. Confirm the setup and required reporting fit entirely within Cloudflare's free tier.
- [x] Prepare a single production-only beacon and the schema-validated interaction endpoint.
- [ ] Verify the live cookieless configuration and coverage of required dimensions and metrics.
- [ ] Prepare least-privilege GraphQL Analytics API access for future AXIOM use. Verify the read-only token with a successful scoped query and check that the required datasets and fields are available on the free tier.
- [ ] Record the actual site configuration, metric definitions and GraphQL verification details in [ANALYTICS.md](ANALYTICS.md), with credentials kept in the approved secret store.
- [ ] Verify that the built About page posts to the approved Formspree endpoint, keeps the receiving address out of public assets and leaves spam protection enabled. Confirm the Free plan has quota for email notification delivery.
- [ ] Record the name-clearance check and final asset-publication authorization before promotion.

### Immediately after the approved production deployment

- [ ] Confirm the beacon loads once and successfully sends data from the public hostname. Confirm that the resulting traffic appears in the dedicated dashboard and in GraphQL, and record evidence in [ANALYTICS.md](ANALYTICS.md#production-verification).
- [ ] Confirm aggregate click events arrive in the production dataset, including a genuine Buy Me a Coffee click without a payment, and verify the read-only SQL query.
- [ ] On every production deployment, send one synthetic contact submission from the final public About URL. Complete any spam challenge and verify actual receipt in the designated inbox, with the unique test reference, `ArkLoom Web` in the subject and the correct Reply-To. If the message is missing, check the verified target, notifications, and the Spam and Over Limit folders in Formspree before retesting. Record the public URL, deployment commit, UTC time and result. Keep the deployment check pending until inbox delivery is confirmed.
- [ ] Mark ArkLoom launch-ready only after the analytics checks, production inbox delivery and the other release gates pass.

### Operations verification, 3 December 2026

Routine publication uses the pinned Cloudflare CLI and the account REST API from the protected GitHub production environment. The job checks the account subdomain, records the active version, publishes the scanned artifact with a unique commit/run annotation and verifies that annotation before public smoke tests. A failed update restores the prior version. A failed initial launch disables the public route and previews. The recovery routine refuses to modify another run's deployment. Inspect the **deploy-production** job summary for the confirmed deployment ID and recovery outcome. The provider adapter was rehearsed with isolated responses. Live provider authorization and edge behavior still need a protected run.

The analytics reader workflow includes an hourly post-launch check of the About page and the Worker’s rolling 24-hour error and invocation counts. Five Worker errors or 80,000 invocations fail the check. These are operating thresholds for this Worker. Account-wide limits, security-denial alerts and actual owner notification require separate evidence. A successful empty analytics query establishes access only. GitHub Actions failure notifications must reach the owner during a drill before alert delivery can be recorded as verified.

The owner workstation runs a daily encrypted backup of public main with 31-day retention. The WSL user timer runs when the workstation and user manager are available. The OpenSSL CMS archive uses AES-256-GCM. Its private key requires the owner's Windows DPAPI profile. The timer ran successfully and an independent Git clone restored the matching commit and synthetic fixture in 0.80 seconds, from an archive 2.04 seconds old. That snapshot age is an observation from the rehearsal. The scheduled recovery point is normally within a day when the workstation is available. To repeat, run `systemctl --user start arkloom-recovery.service`, then `python3 ops/recovery.py restore-test` from the owner session. Keep archives, keys, DPAPI material and detailed proof outside Git. Loss of this workstation and Windows profile is outside this rehearsal. The synthetic fixture was generated locally. Formspree, mailbox and analytics records were outside the archive.

Before approval, retain private evidence for provider deployment paths and privileges, protections available on the shared workers.dev domain, free-tier account limits, receipt of monitoring alerts, and the lifecycle of hosted contact data. The site has no application database or individual analytics profiles. Extending backups to correspondence would create another store of personal data. The owner should explicitly determine the retention and backup scope before introducing any such store. Final-host redirects/HSTS, RUM and donation-event arrival, and receipt of the live contact test belong to post-publication acceptance.

### Controlled first launch

This decision applies only to this S2 catalogue. On 3 December 2026, Yinon Coscas explicitly authorized the ten existing operational exceptions through 3 December 2027 and delegated transcription to Codex on PR #2. Credential expiry and mandatory preflight and live checks keep their original schedules. Entries describe limitations and retain their accepted-risk status in the gate output.

1. **Before publication.** Require the security gate, reviewed commit, independent CodeQL, tests, scanned build, recovery rehearsal and protected GitHub environments. Keep the launch variable unset during bootstrap. After merge, manually dispatch **Verify analytics reader** on main. It reads the Worker account/deployment state and queries both analytics APIs. Neither job publishes. Only after success, set the existing launch switch and dispatch **deploy-production** on the same reviewed main revision. Every automatic publication also depends on successful credential checks.
2. **Immediately after publication.** Automated smoke checks the commit, anonymous routes, private-path 404s, HTTP upgrade, HTTPS headers and rejected cross-origin writes. Critical failure restores the prior version or disables the first public route. Complete the existing live browser, beacon, donation-event and synthetic inbox checks. Keep acceptance open until observed.
3. **Architecture-specific limitations.** The owner keeps contact records in Formspree and the receiving mailbox. The tested website backup covers site source. The dated register records residual provider-admin, WAF, spending and alert-delivery limitations. Reassess before adding accounts, uploads, installers, paid services or a database.

Production requests enter the Worker before the static asset binding so plaintext can be upgraded to canonical HTTPS. Static GET and HEAD requests use the native assets service. Account for these invocations in the existing Free quota monitor.
