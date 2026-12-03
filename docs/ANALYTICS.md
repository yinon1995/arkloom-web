# ArkLoom Web Analytics

The founder configured Web Analytics for `arkloom-web.arkloom.workers.dev`. GitHub stores the approved public beacon identifier in `ARKLOOM_RUM_TOKEN`. The emitted loader checks the exact origin. Isolated Chromium requested the beacon once at the production origin and zero times at a preview origin using intercepted responses. Live traffic and API acceptance remain pending. See the [deployment checklist](IMPLEMENTATION_HANDOFF.md#deployment-readiness-checklist).

## Production configuration

- Create a dedicated Cloudflare Web Analytics site for ArkLoom’s canonical production hostname. Use Cloudflare’s free tier throughout. Confirm that the site, required reports and GraphQL datasets are available under the actual account’s free entitlements. [Setup guide](https://developers.cloudflare.com/web-analytics/get-started/)
- Enable one Cloudflare beacon on the production pages using the installation method appropriate to the approved host. Verify that analytics uses no cookies, persistent visitor IDs or fingerprinting and receives no form contents or other personal data from site code. Keep local and preview traffic out of the production site’s reports. [Data collection](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/)
- Use the manual beacon once per page. Build-time variables are `ARKLOOM_ORIGIN` and public `ARKLOOM_RUM_TOKEN`. Only the canonical HTTPS origin collects application events. Local, preview and 404 pages omit the beacon. Check the beacon's network destination and CSP in an anonymous browser.
- The Worker name is `arkloom-web` and the event dataset is `arkloom_web_events`. Store account identifiers, site configuration and API credentials in the appropriate deployment environment.
- Cloudflare documents six months of Web Analytics history and sampling after seven days. Workers Free lists 100,000 Worker requests per day and 10 ms CPU per invocation. Analytics Engine lists 100,000 writes and 10,000 reads per day on Free with three months of retention. Confirm the actual account entitlement and current quota behavior before enabling. [RUM FAQ](https://developers.cloudflare.com/web-analytics/faq/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Analytics Engine pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/) · [Retention](https://developers.cloudflare.com/analytics/analytics-engine/limits/)

## Metric definitions

| Metric | Definition |
| --- | --- |
| Visits | Measured entrances from an external site or a direct visit. A visit can include several page views. |
| Page views | HTML page loads measured by the browser beacon. |
| Unique visitors | A distinct-person count. ArkLoom does not derive this metric from visits or maintain an identifier for it. |
| Countries | Counts grouped by the visitor country reported by Cloudflare. |
| Referral sources | Traffic grouped by the referring host when one is supplied. Direct or unavailable referrals should be reported separately from known hosts. |
| Popular pages | Production URL paths ranked by page-view count over the selected reporting period. |
| Applications | Page views grouped by the six `/apps/<slug>/` paths. Application selection clicks are reported separately. |
| Devices | Browser-reported device type, browser and operating-system dimensions available in Web Analytics. |
| Performance | Browser-measured page-load time and Core Web Vitals. Largest Contentful Paint (LCP) measures when the main content renders, Interaction to Next Paint (INP) measures responsiveness, and Cumulative Layout Shift (CLS) measures visual stability. Report the 75th percentile for Core Web Vitals. |

Record the reporting window and any sampling when comparing dashboard and API results. The figures represent activity observed by the browser beacon. Browser settings and blockers can limit coverage. [Metrics](https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/) · [Dimensions](https://developers.cloudflare.com/web-analytics/data-metrics/dimensions/) · [Core Web Vitals](https://developers.cloudflare.com/web-analytics/data-metrics/core-web-vitals/) · [Sampling](https://developers.cloudflare.com/web-analytics/faq/#is-the-data-sampled)

## Read-only GraphQL access for AXIOM

Before deployment, prepare a dedicated token with **Account Analytics Read** for the ArkLoom Cloudflare account and no write permissions. Keep it in the approved secret store and restrict queries to the ArkLoom site even when the token is account-scoped. Verify access with a scoped, read-only GraphQL query. Use the API’s Settings node to confirm dataset and field availability and query limits on the free tier. Record the permission scope, dataset and field mappings, and a sanitized working query for future AXIOM integration. Treat a GraphQL response with errors as a failed check even if HTTP reports success. [Authentication](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/) · [Dataset discovery](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/)

For the independent reader, open [API Tokens](https://dash.cloudflare.com/profile/api-tokens), choose **Create Token → Create Custom Token**, and name it **ArkLoom Analytics Read**. Grant **Account → Account Analytics → Read**. Under **Account Resources**, include only the ArkLoom account. Set an expiry. In the [analytics-readonly GitHub environment](https://github.com/yinon1995/arkloom-web/settings/environments/29483558419/edit), select **Add environment secret** and save the token as `ARKLOOM_ANALYTICS_READ_TOKEN`. The account permission may cover other sites in that account, so queries must also filter by the ArkLoom site or dataset. Use a separate read-only runner with bearer authentication. Keep this credential outside website builds and the deploy job. Verify the reader itself against both examples below. Connector access alone verifies only the connector identity. [Cloudflare token setup](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/)

The reader environment accepts only the protected `main` branch, has administrator bypass disabled, and stores its own account variable. The reader filters by the exact production hostname and groups by site tag. It fails if more than one site reports page views for that host. After the verification workflow reaches main, run **Actions → Verify analytics reader → Run workflow → main**. The job uses only the reader credential and prints aggregate counts for the last 24 hours. A successful zero-row query verifies access; production acceptance additionally requires known traffic and matching interactions.

POST a JSON object containing `query` and named `variables` to `https://api.cloudflare.com/client/v4/graphql` with the scoped bearer token. On 3 December, the connected account accepted this query with a synthetic site tag and returned zero rows. Both RUM datasets were enabled, with a 93-day maximum query span, 184-day maximum lookback and 10,000 rows per page. The dedicated read-only token and real production data are pending.

```graphql
query ArkLoomDaily($account: string, $site: string, $from: Time, $until: Time) {
  viewer {
    accounts(filter: {accountTag: $account}) {
      rumPageloadEventsAdaptiveGroups(
        filter: {siteTag: $site, datetime_geq: $from, datetime_lt: $until}
        limit: 100
        orderBy: [date_ASC]
      ) {
        dimensions { date }
        count
        sum { visits }
      }
    }
  }
}
```

Use UTC intervals with an inclusive start and exclusive end. Sum daily page views and visits for seven-day or calendar-month periods. Query a single period's Web Vitals at its reported percentile via `rumWebVitalsEventsAdaptiveGroups`. Averaging daily percentiles does not recover a monthly percentile. Use `requestPath` for per-application views, and confirm dimension names for geography, referrers, device, operating system and browser in the account schema.

## Interaction events

The site sends schema-validated clicks to same-origin `POST /api/events` without waiting before navigation. The Worker writes only to Analytics Engine. The Cloudflare-generated `timestamp` is UTC. `index1` and `blob1` store the event name. `blob2` is the allowlisted source page path, `blob3` the destination specified below, and `blob4` the placement (header, footer, hero, collection, lineup, related, studio, download or content).

| Event | Destination |
| --- | --- |
| `product_click` | One of `ktiva`, `tevuna`, `asufa`, `meida`, `amira`, `tamlil`, selected from home or the collection |
| `internal_navigation` | An allowlisted same-site page path different from the source |
| `support_click` | `/support/` |
| `donation_click` | `buy-me-a-coffee` |
| `download_click` | `windows` or `macos` for a catalogue installer link, with the product in the source path |

One supported click can produce both a navigation event and a more specific event. Direct entries, address-bar navigation, several context-menu actions, disabled JavaScript, blockers and failed transmissions can skip observation. Cloudflare uses its ingress IP header transiently in a per-location abuse limiter (30 requests per minute per address) before the shared 100-per-minute limiter. Missing addresses share a fallback bucket. These keys are excluded from analytics. A burst or shared network can suppress events. Same-origin validation protects the browser path. Bots that construct allowed requests may still distort totals. Counts are aggregate, with no cookies, persistent visitor IDs, referrer query strings, contact data or client IPs in the event dataset.

Use the same `Account Analytics Read` scope. The legacy account Analytics Engine SQL endpoint returned HTTP 403 with the connector, while the [unified SQL API](https://developers.cloudflare.com/analytics/sql-api/) accepted the following read on 3 December and returned zero rows. POST a JSON body with `scope: { accountTag: … }`, `time_range: { start: …, end: … }` and `query` to `https://api.cloudflare.com/client/v4/analytics/sql`. Use a bearer token scoped to the account. The unified API uses inclusive time-range bounds. For nonoverlapping windows, explicitly use an exclusive upper bound in SQL or adjust the next interval accordingly.

```sql
SELECT toDate(timestamp) AS day, blob1 AS event, blob2 AS source,
       blob3 AS destination, blob4 AS placement, COUNT(*) AS rows
FROM events.analyticsEngine.arkloom_web_events
GROUP BY day, event, source, destination, placement
ORDER BY day DESC, rows DESC
LIMIT 10000
FORMAT JSON
```

The unified endpoint did not expose `_sample_interval` in this probe. Treat `COUNT(*)` as the observed row count. If the dedicated token has access to the legacy endpoint, use `SUM(_sample_interval)` on `arkloom_web_events` for sampling-weighted estimates. Verify both event appearance and the applicable sampling model after launch.

Schedule a monthly export of the previous completed month from both APIs using an approved runner and the read-only token. Keep daily aggregate rows and record the UTC bounds, time of export, query version and sampling information. Store the output in an approved private folder outside website source. Backfill narrow fixed windows where a limit was hit. Calculate weekly and monthly volumes from the daily rows. See [sampling and SQL](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/).

## Future installer downloads

For published releases, fetch the GitHub Releases assets from the relevant application repository and retain each asset ID, product slug, platform and observation timestamp with the asset `download_count`. Periodic snapshots support time-window deltas. Keep replaced asset IDs in historical data because new asset IDs start their own counts. If the site later displays totals, label them as provider-reported downloads and provide the period and update time. An ArkLoom download click, a provider download and an installation are distinct outcomes. Donation clicks likewise do not measure payments or revenue. [GitHub release assets API](https://docs.github.com/en/rest/releases/assets)

## Production verification

Immediately after the first approved production deployment, open the public hostname in a signed-out browser. Follow a referral, visit application pages, click a Support CTA, and open Buy Me a Coffee in a new tab without making a payment. Verify that the beacon loads once per page, network sends succeed, and the test interval has matching dashboard traffic and scoped GraphQL results. Confirm the product, navigation, support and donation rows in SQL and verify an unapproved origin is rejected. Download events remain covered by fixtures until an approved installer is published. Check all dashboard dimensions and confirm preview activity stays out of production.

Record the deployment ID or commit, hostname, verification time in UTC, tested paths, dashboard and GraphQL evidence, and the verifier. If Cloudflare is still processing the data or a required view remains unverified, leave the launch gate pending and recheck. Require both dashboard and GraphQL evidence for launch sign-off.
