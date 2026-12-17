export const NOTIFICATION_DEVICE_STORAGE_PREFIX =
  "VaxInfo.notification_device_id";

export function notificationDeviceStorageKey(userId) {
  return `${NOTIFICATION_DEVICE_STORAGE_PREFIX}.${userId || "anonymous"}`;
}
