import { useState, useEffect } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { SettingsGroup, SettingsRow } from "./SettingsGroup";

export function EmailChoice() {
  const { authenticatedRequest } = useAuth();
  const [value,setValue] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  async function update(read) {
    setBusy(true);
    try {
      const data = await authenticatedRequest(read ? api.emailChoice : token => api.setEmailChoice(token,!value));
      setValue(data.enabled);
      setError(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  useEffect(() => { update(true); }, []);
  return <SettingsGroup label="Optional email">
    <SettingsRow icon="mail-outline" label={error?"Could not update. Tap to retry.":"One reminder after seven days away"}
      value={value===null?"":value?"On":"Off"} disabled={busy} onPress={()=>update(value===null || error)} />
  </SettingsGroup>;
}
