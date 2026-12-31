import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../config";

const key = "guest.alerts." + API_BASE_URL.replace(/[^a-zA-Z0-9._-]/g, "_");
const web = Platform.OS === "web";

export async function readAlertProfile() {
  const value = web ? await AsyncStorage.getItem(key) : await SecureStore.getItemAsync(key);
  return value ? JSON.parse(value) : null;
}

export async function saveAlertProfile(token, verified) {
  const value = JSON.stringify({ token, verified });
  if (web) return AsyncStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value);
}

export async function clearAlertProfile() {
  if (web) return AsyncStorage.removeItem(key);
  return SecureStore.deleteItemAsync(key);
}

export async function guestAlertHeaders() {
  try {
    const profile = await readAlertProfile();
    if (profile?.verified) return { "X-Guest-Alert-Token": profile.token };
  } catch {
    // Optional notifications must never prevent guest submissions.
  }
  return {};
}
