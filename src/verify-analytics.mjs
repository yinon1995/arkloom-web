// Protected, manually dispatched reader. Output contains aggregate counts only.
import assert from 'node:assert/strict';

const { ARKLOOM_ANALYTICS_READ_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env;
assert.ok(token, 'Missing analytics reader secret');
assert.ok(/^[a-f0-9]{32}$/i.test(account ?? ''), 'Missing or invalid account identifier');
const host = 'arkloom-web.arkloom.workers.dev';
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
  query: `query($account:string,$host:string,$from:Time,$until:Time){
    viewer{accounts(filter:{accountTag:$account}){
      rumPageloadEventsAdaptiveGroups(limit:2,filter:{requestHost:$host,datetime_geq:$from,datetime_lt:$until}){count dimensions{siteTag}}
    }}}`,
  variables: { account, host, from, until },
});
const accounts = graphql.data?.viewer?.accounts;
assert.equal(accounts?.length, 1, 'Account not visible to this reader');
const pages = accounts[0].rumPageloadEventsAdaptiveGroups;
assert.ok(Array.isArray(pages), 'RUM dataset not readable');
assert.ok(pages.length <= 1, 'Multiple Web Analytics sites reported for the production host');
const sql = await query('analytics/sql', {
  scope: { accountTag: account }, time_range: { start: from, end: until },
  query: 'SELECT count() AS observed, countIf(blob1 = \'donation_click\') AS donations FROM events.analyticsEngine.arkloom_web_events FORMAT JSON',
});
const observed = sql.data?.[0]?.observed;
assert.ok(observed != null && /^\d+$/.test(String(observed)), 'Event dataset did not return a count');
console.log('Reader authorized. Last 24h: page views %s, observed event rows %s.', pages[0]?.count ?? 0, observed);

const donations = sql.data[0].donations;
assert.ok(donations != null && /^\d+$/.test(String(donations)), 'Missing donation-click count');
console.log('Observed donation-click rows in the last 24h: %s', donations);
