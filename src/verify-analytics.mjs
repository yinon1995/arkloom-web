// Protected, manually dispatched reader. Output contains aggregate counts only.
import assert from 'node:assert/strict';

const { ARKLOOM_ANALYTICS_READ_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, ARKLOOM_RUM_SITE_TAG: site } = process.env;
assert.ok(token, 'Missing analytics reader secret');
assert.ok([account, site].every(id => /^[a-f0-9]{32}$/i.test(id ?? '')), 'Missing or invalid account/site identifier');
const until = new Date().toISOString();
const from = new Date(Date.parse(until) - 86_400_000).toISOString();

async function query(path, body) {
  const result = await fetch('https://api.cloudflare.com/client/v4/' + path, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20_000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!result.ok) throw new Error(path + ' returned HTTP ' + result.status);
  const data = await result.json();
  if (data.success === false || data.errors?.length) throw new Error(path + ' rejected the query');
  return data;
}

const graphql = await query('graphql', {
  query: `query($account:string,$site:string,$from:Time,$until:Time){
    viewer{accounts(filter:{accountTag:$account}){
      rumPageloadEventsAdaptiveGroups(limit:1,filter:{siteTag:$site,datetime_geq:$from,datetime_lt:$until}){count}
    }}}`,
  variables: { account, site, from, until },
});
const accounts = graphql.data?.viewer?.accounts;
assert.equal(accounts?.length, 1, 'Account not visible to this reader');
const pages = accounts[0].rumPageloadEventsAdaptiveGroups;
assert.ok(Array.isArray(pages), 'RUM dataset not readable');
const sql = await query('analytics/sql', {
  scope: { accountTag: account }, time_range: { start: from, end: until },
  query: 'SELECT count() AS observed FROM events.analyticsEngine.arkloom_web_events FORMAT JSON',
});
const observed = sql.data?.[0]?.observed;
assert.ok(observed != null && /^\d+$/.test(String(observed)), 'Event dataset did not return a count');
console.log('Reader authorized. Last 24h: page views %s, observed event rows %s.', pages[0]?.count ?? 0, observed);
