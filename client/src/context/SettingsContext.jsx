import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SETTINGS } from "../data/defaultSettings.js";
import { cachedPublicSettings, fetchPublicSettings } from "../lib/adminApi.js";

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(
    () => cachedPublicSettings() || DEFAULT_SETTINGS,
  );

  const revision = useRef(0);
  const refreshSettings = useCallback(async () => {
    const request = ++revision.current;
    try {
      const next = await fetchPublicSettings();
      if (next && request === revision.current) setSettings(next);
    } catch {
      /* keep last known settings */
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    const onUpdate = (event) => {
      if (event.detail) {
        // Apply the saved season immediately, even over an open admin dialog.
        revision.current++;
        setSettings(event.detail);
      } else {
        refreshSettings();
      }
    };
    const poll = () => {
      if (!document.hidden) refreshSettings();
    };
    const interval = window.setInterval(poll, 30000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("gs:settings-updated", onUpdate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("gs:settings-updated", onUpdate);
    };
  }, [refreshSettings]);

  const value = useMemo(
    () => ({ settings, refreshSettings }),
    [settings, refreshSettings],
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
