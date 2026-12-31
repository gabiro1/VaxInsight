const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = path => fs.readFileSync(require.resolve(path),"utf8");

test("both verified tracking screens expose optional email settings", () => {
  assert.match(read("../src/screens/GuestQuestionScreen.js"),/answer && <GuestAlertSettings kind="question"/);
  assert.match(read("../src/screens/TrackNarrativeScreen.js"),/!narrativeId && tracking.is_guest && <GuestAlertSettings kind="narrative"/);
  const form=read("../src/components/GuestAlertSettings.js");
  assert.match(read("../src/components/GuestProfileMenu.js"), /Turn on notifications/);
  assert.match(read("../src/navigation/RootNavigator.js"), /name="GuestNotifications"/);
  for (const name of ["Narrative", "Question"]) {
    assert.match(read("../src/screens/" + name + "ComposerScreen.js"), /user \? undefined : await guestAlertHeaders/);
  }
  assert.match(form, /open, setOpen\] = useState\(false\)/);
  assert.match(form, /if \(action === "subscribe"\) \{\s*Object.assign\(body, \{ address: address.trim\(\), consent: true/);
  for (const step of ["email", "verify", "on"]) assert.ok(form.includes('step === "' + step + '" &&'));
  for(const action of ["status","subscribe","verify","unsubscribe"]) assert.ok(form.includes('act("'+action+'")'));
  for(const locale of ["en","rw","fr"]) assert.ok(form.includes(locale+":{title:"));
});

test("guest settings client uses existing receipt in body for each operation",async () => {
  const script=read("../src/api/client.js").replace('import { API_BASE_URL } from "../config";','const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ","");
  const calls=[];
  const api=vm.runInNewContext(script+"\napi",{AbortController,setTimeout,clearTimeout,fetch:async(path,opts)=>{
    calls.push({path,opts}); return {ok:true,headers:{get:()=>"application/json"},json:async()=>({})};
  }});
  const keys={kind:"question",reference:"fixture-ref",tracking_code:"private-fixture"};
  for(const action of ["status","subscribe","verify","unsubscribe"]) {
    const extra=action==="subscribe" ? {address:"fixture@example.org",consent:true,language:"rw"} :
      action==="verify" ? {verification:"verification-fixture"} : {};
    await api.guestAlertSettings(action,{...keys,...extra});
    const {path,opts}=calls.at(-1);
    assert.equal(path,"/guest-alerts/"+action);
    assert.equal(opts.method,"POST");
    assert.deepEqual(JSON.parse(opts.body),{...keys,...extra});
  }
});
