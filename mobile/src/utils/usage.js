import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "../api/client";

const key = "vaxinfo.usage.v1";
let queue = Promise.resolve();
const day = () => Math.floor(Date.now() / 86400000);

// Only this device knows whether this is the first successful action.
function update(fn) {
  queue = queue.then(async () => {
    const state = JSON.parse(await AsyncStorage.getItem(key) || "null");
    return fn(state);
  }).catch(() => false);
  return queue;
}

export const enabled = () => update(state => Boolean(state));
export const optIn = async on => {
  const saved = await update(async () => {
    if (on) await AsyncStorage.setItem(key, JSON.stringify({ first: day(), last: day(), sent: [] }));
    else await AsyncStorage.removeItem(key);
    return true;
  });
  if (!saved) throw Error("Storage unavailable");
  if (on) { track("app_opened"); track("onboarding_completed"); }
};

export function track(event) {
  return update(async state => {
    if (!state || state.sent.includes(event)) return false;
    if (event === "core_action_failed" && state.sent.includes("core_action_completed")) return false;
    if (event !== "screen_error") state.sent.push(event);
    await AsyncStorage.setItem(key, JSON.stringify(state));
    api.countUsage(event).catch(() => {});
    return true;
  });
}

export function onReturn() {
  return update(async state => {
    if (!state) return false;
    const now = day();
    const ask = now - state.last >= 7 && !state.asked;
    state.asked = state.asked || ask;
    state.last = now;
    await AsyncStorage.setItem(key, JSON.stringify(state));
    if ([1,7,30].includes(now - state.first)) track("return_" + (now - state.first));
    return ask;
  });
}
