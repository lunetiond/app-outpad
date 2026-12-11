import { mapInvokeError, openDataFolder } from "../../lib/invoke";
import { ACCENT_PRESETS } from "../../lib/types";
import { strings } from "../../strings";
import { useSettingsStore } from "../../stores/settings-store";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore } from "../../stores/vault-store";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import type { AppSettings, AccentId, LineSpacing, TextSize, ThemePreference } from "../../lib/types";

export function SettingsPanel() {
  const open = useUiStore((s) => s.settingsOpen);
  const section = useUiStore((s) => s.settingsSection);
  const closeSettings = useUiStore((s) => s.closeSettings);
  const openSettings = useUiStore((s) => s.openSettings);
  const settings = useSettingsStore((s) => s.settings);
  const patch = useSettingsStore((s) => s.patch);
  const dataDir = useVaultStore((s) => s.dataDir);
  const sections = [
    { id: "appearance" as const, label: strings.appearance },
    { id: "storage" as const, label: strings.storage },
  ];

  return (
    <Dialog side="right" open={open} onOpenChange={(value) => (value ? openSettings(section) : closeSettings())} title={strings.settings}>
      <div className="flex h-full">
        <nav className="w-44 border-r border-[var(--border)] bg-[var(--bg-sidebar)] p-[var(--space-2)]">
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mb-[var(--space-1)] w-full rounded-[var(--radius-sm)] px-[var(--space-2)] py-[var(--space-2)] text-left text-[14px] ${
                section === item.id ? "bg-[var(--bg-active)]" : "hover:bg-[var(--bg-hover)]"
              }`}
              onClick={() => openSettings(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="flex-1 overflow-y-auto p-[var(--space-5)]">
          {section === "appearance" ? (
            <Appearance settings={settings} patch={patch} />
          ) : null}
          {section === "storage" ? (
            <div>
              <h2 className="mb-[var(--space-3)] text-[16px] font-semibold">{strings.storage}</h2>
              <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.dataLocation}</p>
              <p className="mb-[var(--space-4)] break-all text-[14px]">{dataDir ?? ""}</p>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await openDataFolder();
                  } catch (err) {
                    useUiStore.getState().pushToast(mapInvokeError(err), "danger");
                  }
                }}
              >
                {strings.showInExplorer}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

function Appearance({
  settings,
  patch,
}: {
  settings: AppSettings;
  patch: (partial: Partial<AppSettings>) => Promise<void>;
}) {
  return (
    <div>
      <h2 className="mb-[var(--space-4)] text-[16px] font-semibold">{strings.appearance}</h2>
      <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.language}</p>
      <div className="mb-[var(--space-5)] flex gap-[var(--space-2)]">
        <Button
          variant={settings.language === "id" ? "solid" : "outline"}
          onClick={() => {
            void (async () => {
              await patch({ language: "id" });
              window.location.reload();
            })();
          }}
        >
          {strings.languageIndonesian}
        </Button>
        <Button
          variant={settings.language === "en" ? "solid" : "outline"}
          onClick={() => {
            void (async () => {
              await patch({ language: "en" });
              window.location.reload();
            })();
          }}
        >
          {strings.languageEnglish}
        </Button>
      </div>
      <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.theme}</p>
      <div className="mb-[var(--space-5)] flex gap-[var(--space-2)]">
        {(
          [
            ["light", strings.themeLight],
            ["dark", strings.themeDark],
            ["oled", strings.themeOled],
            ["system", strings.themeSystem],
          ] as Array<[ThemePreference, string]>
        ).map(([value, label]) => (
          <Button
            key={value}
            variant={settings.theme === value ? "solid" : "outline"}
            onClick={() => void patch({ theme: value })}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.accent}</p>
      <div className="mb-[var(--space-5)] flex flex-wrap gap-[var(--space-2)]">
        {ACCENT_PRESETS.map((id: AccentId) => (
          <button
            key={id}
            type="button"
            aria-label={id}
            className={`h-7 w-7 rounded-full border ${
              settings.accent === id ? "border-[var(--text)]" : "border-transparent"
            }`}
            style={{ background: `var(--block-${id}-text)` }}
            onClick={() => void patch({ accent: id })}
          />
        ))}
      </div>
      <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.textSize}</p>
      <div className="mb-[var(--space-5)] flex gap-[var(--space-2)]">
        {(
          [
            ["small", strings.textSmall],
            ["medium", strings.textMedium],
            ["large", strings.textLarge],
          ] as Array<[TextSize, string]>
        ).map(([value, label]) => (
          <Button
            key={value}
            variant={settings.text_size === value ? "solid" : "outline"}
            onClick={() => void patch({ text_size: value })}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="mb-[var(--space-2)] text-[14px] text-[var(--text-muted)]">{strings.lineSpacing}</p>
      <div className="flex gap-[var(--space-2)]">
        {(
          [
            ["tight", strings.spacingTight],
            ["normal", strings.spacingNormal],
            ["loose", strings.spacingLoose],
          ] as Array<[LineSpacing, string]>
        ).map(([value, label]) => (
          <Button
            key={value}
            variant={settings.line_spacing === value ? "solid" : "outline"}
            onClick={() => void patch({ line_spacing: value })}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
