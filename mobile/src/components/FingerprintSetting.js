import { useRef, useState } from "react";
import { Platform } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { biometricCopy } from "../i18n/biometrics";
import { ConfirmDialog } from "./ConfirmDialog";
import { SettingsRow } from "./SettingsGroup";

export function FingerprintSetting({ busy, setBusy, setError }) {
  const { user, biometricEnabled, configureBiometrics } = useAuth();
  const { language, t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const pending = useRef(false);
  if (!user || Platform.OS !== "android") return null;
  const bio = biometricCopy(language);

  const confirm = async () => {
    if (pending.current || busy) return;
    pending.current = true;
    setVisible(false);
    setBusy(true);
    try {
      if (!(await configureBiometrics(!biometricEnabled, bio.title))) {
        setError(bio.unavailable);
      }
    } catch {
      setError(bio.failed);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <SettingsRow
        icon="finger-print-outline"
        label={bio.title}
        value={biometricEnabled ? bio.on : bio.off}
        disabled={busy}
        onPress={() => { setError(""); setVisible(true); }}
      />
      <ConfirmDialog
        visible={visible}
        title={bio.title}
        description={biometricEnabled ? bio.remove : bio.setup}
        confirmLabel={biometricEnabled ? bio.disable : bio.enable}
        cancelLabel={t.cancel}
        onCancel={() => setVisible(false)}
        onConfirm={confirm}
      />
    </>
  );
}
