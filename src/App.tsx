import { useEffect, useState } from "react";
import { AppShell } from "./app/app-shell";
import { KitPage } from "./app/kit-page";
import { SettingsPanel } from "./components/settings/settings-panel";
import { ToastViewport } from "./components/ui/toast";
import { useSettingsStore } from "./stores/settings-store";

export default function App() {
  const load = useSettingsStore((s) => s.load);
  const [kit, setKit] = useState(() => window.location.hash === "#kit");

  useEffect(() => {
    void load();
    const onHash = () => setKit(window.location.hash === "#kit");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [load]);

  return (
    <>
      {kit ? (
        <>
          <KitPage />
          <SettingsPanel />
        </>
      ) : (
        <AppShell />
      )}
      <ToastViewport />
    </>
  );
}
