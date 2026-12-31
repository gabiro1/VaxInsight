import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "VaxInfo.biometricKey";
const DATA = "VaxInfo.biometricSession";
const options = { keychainService: "VaxInfo.biometric.v1", requireAuthentication: true };
// Separate keychain service so the probe prompt never touches the real vault key.
const PROBE_KEY = "VaxInfo.biometricProbeKey";
const probeOptions = { keychainService: "VaxInfo.biometric.probe.v1", requireAuthentication: true };

// Only the Android keystore can release this key. Keep it in memory while
// unlocked so that a routine refresh never needs a second biometric prompt.
export function createBiometricVault() {
  let key = null;

  async function save(tokens, encryptionKey = key) {
    const { aesEncryptAsync } = require("expo-crypto");
    const bytes = new TextEncoder().encode(JSON.stringify(tokens));
    const sealed = await aesEncryptAsync(bytes, encryptionKey);
    await SecureStore.setItemAsync(DATA, await sealed.combined("base64"));
  }

  return {
    hasSession: async () => Platform.OS === "android" && !!(await SecureStore.getItemAsync(DATA)),
    unlocked: () => key !== null,
    lock() { key = null; },
    save,
    // Always run a real Keystore-backed fingerprint scan first, even when no
    // account credential is stored. Only report an outcome after the touch ends.
    async probe(authenticationPrompt) {
      if (Platform.OS !== "android" || !SecureStore.canUseBiometricAuthentication()) {
        return "unavailable";
      }
      try {
        await SecureStore.setItemAsync(PROBE_KEY, "probe", { ...probeOptions, authenticationPrompt });
        // An enrolled phone finger matched, but no account is linked to it here.
        return "notLinked";
      } catch {
        // Finger not recognized, prompt cancelled, or too many failed touches.
        return "notRecognized";
      } finally {
        try { await SecureStore.deleteItemAsync(PROBE_KEY, probeOptions); } catch {}
      }
    },
    async enable(tokens, authenticationPrompt) {
      if (!SecureStore.canUseBiometricAuthentication()) return false;
      const { AESEncryptionKey } = require("expo-crypto");
      const next = await AESEncryptionKey.generate();
      await SecureStore.setItemAsync(KEY, await next.encoded("base64"), { ...options, authenticationPrompt });
      await save(tokens, next);
      key = next;
      return true;
    },
    async open(authenticationPrompt) {
      const secret = await SecureStore.getItemAsync(KEY, { ...options, authenticationPrompt });
      if (!secret) return null;
      const { AESEncryptionKey, AESSealedData, aesDecryptAsync } = require("expo-crypto");
      const next = await AESEncryptionKey.import(secret, "base64");
      const sealed = await SecureStore.getItemAsync(DATA);
      if (!sealed) return null;
      const bytes = await aesDecryptAsync(AESSealedData.fromCombined(sealed), next);
      const tokens = JSON.parse(new TextDecoder().decode(bytes));
      if (!tokens.grant && (!tokens.access_token || !tokens.refresh_token)) return null;
      key = next;
      return tokens;
    },
    async clear() {
      key = null;
      if (Platform.OS !== "android") return;
      await SecureStore.deleteItemAsync(DATA);
      await SecureStore.deleteItemAsync(KEY, options);
    },
  };
}
