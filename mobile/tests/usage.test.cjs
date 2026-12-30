const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('consent, first success, return survey and opt out', async () => {
  let value, now = 0;
  const events = [];
  const code = fs.readFileSync(require.resolve('../src/utils/usage.js'),'utf8').replace(/^import .*$/gm,'').replaceAll('export ','');
  const usage = Function('AsyncStorage','api','Date',code+';return {track,onReturn,optIn,enabled}')(
    {getItem:async()=>value,setItem:async(k,v)=>{value=v},removeItem:async()=>{value=null}},
    {countUsage:async event=>events.push(event)}, {now:()=>now});
  await usage.track('app_opened');
  assert.deepEqual(events,[]);
  await usage.optIn(true);
  for (const e of ['core_action_started','core_action_completed','core_action_completed']) await usage.track(e);
  now = 7*86400000;
  assert.equal(await usage.onReturn(),true);
  assert.equal(await usage.onReturn(),false);
  await usage.optIn(false);
  await usage.track('stop_other');
  assert.deepEqual(events,['app_opened','onboarding_completed','core_action_started','core_action_completed','return_7']);
  assert.equal(value,null);
});
