// Hourly protected reader. Emit aggregate operating signals only.
import assert from 'node:assert/strict';
const until = new Date().toISOString();
const from = new Date(Date.parse(until) - 86400000).toISOString();
const page = await fetch('https://arkloom-web.arkloom.workers.dev/about/', {
  redirect: 'error', signal: AbortSignal.timeout(15000),
});
assert.equal(page.status, 200, 'Public About page unavailable');
const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
  headers: { Authorization: 'Bearer ' + process.env.ARKLOOM_ANALYTICS_READ_TOKEN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: `query($account:string,$from:Time,$until:Time){
    viewer{accounts(filter:{accountTag:$account}){
      workersInvocationsAdaptive(limit:1,filter:{scriptName:"arkloom-web",datetime_geq:$from,datetime_leq:$until}){
        sum{requests errors}
      }
    }}}`, variables: { account: process.env.CLOUDFLARE_ACCOUNT_ID, from, until } }),
});
assert.ok(response.ok, 'Worker usage API HTTP ' + response.status);
const payload = await response.json();
assert.ok(!payload.errors?.length, 'Worker usage query denied or invalid');
const rows = payload.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive;
assert.ok(Array.isArray(rows), 'Worker usage unavailable');
const totals = rows.length ? rows[0].sum : { requests: 0, errors: 0 };
assert.ok(Number.isFinite(totals.requests) && Number.isFinite(totals.errors), 'Invalid usage response');
console.log('Rolling 24h Worker requests %d, errors %d', totals.requests, totals.errors);
assert.ok(totals.requests < 80000, 'Worker request volume exceeded warning threshold');
assert.ok(totals.errors < 5, 'Worker error threshold exceeded');
