import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Code,
  Highlighter,
  Italic,
  Link2,
  PaintBucket,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { strings } from "../../strings";

export type TextMenuCallbacks = {
  hasSelection: boolean;
  activeStyles: Record<string, unknown>;
  currentBlockType: string;
  currentAlignment: string;
  onClose: () => void;
  onToggleStyle: (key: "bold" | "italic" | "underline" | "strike" | "code") => void;
  onSetTextColor: (color: string) => void;
  onSetBackgroundColor: (color: string) => void;
  onCreateLink: () => void;
  onAlign: (position: string) => void;
  onClearFormat: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onSelectAll: () => void;
};

const COLORS = [
  "default",
  "gray",
  "brown",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "red",
] as const;

type SubmenuId = "turnInto" | "textColor" | "backgroundColor" | "align" | null;

export function TextContextMenu({
  x,
  y,
  ...callbacks
}: { x: number; y: number } & TextMenuCallbacks) {
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuId>(null);
  const [palette, setPalette] = useState<"text" | "background" | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const width = 260;
  const left = Math.max(8, Math.min(x, window.innerWidth - width - 8));
  const top = Math.max(8, Math.min(y, window.innerHeight - 520));
  const submenuSide: "right" | "left" =
    left + width + 230 < window.innerWidth ? "right" : "left";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (openSubmenu) {
          setOpenSubmenu(null);
          return;
        }
        callbacks.onClose();
        return;
      }
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>("[data-textmenu-item]"),
      ).filter((item) => item.offsetParent !== null);
      const activeIndex = items.indexOf(document.activeElement as HTMLElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        (items[activeIndex + 1] ?? items[0])?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        (items[activeIndex - 1] ?? items[items.length - 1])?.focus();
      } else if (event.key === "ArrowRight") {
        const current = items[activeIndex];
        const submenuId = current?.dataset.submenu as SubmenuId | undefined;
        if (submenuId) {
          event.preventDefault();
          setOpenSubmenu(submenuId);
          window.setTimeout(() => {
            panel
              .querySelector<HTMLElement>(`[data-submenu-item="${submenuId}"]`)
              ?.focus();
          }, 0);
        }
      } else if (event.key === "ArrowLeft") {
        if (openSubmenu) {
          event.preventDefault();
          setOpenSubmenu(null);
          panel
            .querySelector<HTMLElement>(`[data-submenu-trigger="${openSubmenu}"]`)
            ?.focus();
        }
      }
    };
    const onWheel = () => callbacks.onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleOpen = (id: Exclude<SubmenuId, null>) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = setTimeout(() => setOpenSubmenu(id), 150);
  };

  const scheduleClose = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    closeTimerRef.current = setTimeout(() => setOpenSubmenu(null), 150);
  };

  const act = (run: () => void) => () => {
    run();
    callbacks.onClose();
  };

  const styleActive = (key: string) => callbacks.activeStyles[key] === true;

  const iconButton = (
    key: string,
    label: string,
    icon: React.ReactNode,
    active: boolean,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      data-textmenu-item=""
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)] ${
        active ? "bg-[var(--accent-soft)]" : ""
      }`}
    >
      {icon}
    </button>
  );

  const alignItems: Array<{ position: string; label: string; icon: React.ReactNode }> = [
    { position: "left", label: strings.alignLeft, icon: <AlignLeft size={16} /> },
    { position: "center", label: strings.alignCenter, icon: <AlignCenter size={16} /> },
    { position: "right", label: strings.alignRight, icon: <AlignRight size={16} /> },
    { position: "justify", label: strings.alignJustify, icon: <AlignJustify size={16} /> },
  ];

  const menuItem = (
    label: string,
    run: () => void,
    options?: {
      shortcut?: string;
      active?: boolean;
      submenu?: Exclude<SubmenuId, null>;
      disabled?: boolean;
    },
  ) => (
    <div
      className="relative"
      onMouseEnter={() => {
        if (options?.submenu) {
          scheduleOpen(options.submenu);
        }
      }}
      onMouseLeave={() => {
        if (options?.submenu) {
          scheduleClose();
        }
      }}
    >
      <button
        type="button"
        data-textmenu-item=""
        data-submenu-trigger={options?.submenu ?? undefined}
        disabled={options?.disabled}
        aria-disabled={options?.disabled || undefined}
        onClick={
          options?.submenu
            ? () => setOpenSubmenu(options.submenu ?? null)
            : act(run)
        }
        className={`flex h-8 w-full items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] px-3 text-left text-[14px] leading-[20px] ${
          options?.disabled
            ? "text-[var(--text-faint)]"
            : "hover:bg-[var(--bg-hover)]"
        } ${options?.active ? "bg-[var(--accent-soft)]" : ""}`}
      >
        <span className="min-w-0 flex-1">{label}</span>
        {options?.shortcut ? (
          <span className="shrink-0 text-[12px] text-[var(--text-muted)]">{options.shortcut}</span>
        ) : null}
        {options?.submenu ? <span className="shrink-0 text-[12px]">›</span> : null}
      </button>
      {options?.submenu && openSubmenu === options.submenu ? (
        <div
          className={`absolute top-0 z-10 w-[220px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] p-[var(--space-1)] shadow-[var(--shadow-menu)] ${
            submenuSide === "right" ? "left-full" : "right-full"
          }`}
        >
          {options.submenu === "textColor" || options.submenu === "backgroundColor" ? (
            <div className="grid grid-cols-5 gap-[var(--space-1)] p-[var(--space-1)]">
              {COLORS.map((color) => {
                const activeValue = callbacks.activeStyles[
                  options.submenu === "textColor" ? "textColor" : "backgroundColor"
                ];
                const isActive =
                  color === "default"
                    ? activeValue === undefined || activeValue === "default"
                    : activeValue === color;
                return (
                  <button
                    key={color}
                    type="button"
                    data-textmenu-item=""
                    data-submenu-item={options.submenu}
                    title={color === "default" ? strings.colorDefault : color}
                    aria-label={color === "default" ? strings.colorDefault : color}
                    aria-pressed={isActive}
                    onClick={act(() =>
                      options.submenu === "textColor"
                        ? callbacks.onSetTextColor(color)
                        : callbacks.onSetBackgroundColor(color),
                    )}
                    className={`relative flex h-9 items-center justify-center rounded-[var(--radius-sm)] text-[16px] font-semibold leading-[20px] hover:bg-[var(--bg-hover)] ${
                      isActive ? "bg-[var(--accent-soft)]" : ""
                    }`}
                    style={
                      color === "default"
                        ? { color: "var(--text)" }
                        : options.submenu === "textColor"
                          ? { color: `var(--block-${color}-text)` }
                          : {
                              color: "var(--text)",
                              background: `var(--block-${color}-bg)`,
                            }
                    }
                  >
                    A
                    {isActive ? (
                      <Check size={12} className="absolute right-1 top-1" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          {options.submenu === "align" ? (
            <div className="flex gap-[var(--space-1)] p-[var(--space-1)]">
              {alignItems.map((item) => {
                const isActive = callbacks.currentAlignment === item.position;
                return (
                  <button
                    key={item.position}
                    type="button"
                    data-textmenu-item=""
                    data-submenu-item="align"
                    title={item.label}
                    aria-label={item.label}
                    aria-pressed={isActive}
                    onClick={act(() => callbacks.onAlign(item.position))}
                    className={`relative flex h-8 flex-1 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)] ${
                      isActive ? "bg-[var(--accent-soft)]" : ""
                    }`}
                  >
                    {item.icon}
                    {isActive ? (
                      <Check size={12} className="absolute right-1 top-1" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const separator = <div className="my-[var(--space-1)] h-px bg-[var(--border)]" />;

  return (
    <div className="fixed inset-0 z-[65]" onMouseDown={() => callbacks.onClose()}>
      <div
        ref={panelRef}
        role="menu"
        aria-label={strings.pageMenu}
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        className="fixed w-[260px] overflow-visible rounded-[8px] border border-[var(--border)] bg-[var(--bg-elevated)] p-[var(--space-1)] shadow-[var(--shadow-menu)] animate-[popover-in_120ms_ease-out]"
        style={{ left, top, transformOrigin: "center" }}
      >
        {callbacks.hasSelection ? (
          <>
            <div className="flex items-center gap-[var(--space-1)] px-[var(--space-1)] py-[var(--space-1)]">
              {iconButton("bold", "Bold", <Bold size={16} />, styleActive("bold"), act(() =>
                callbacks.onToggleStyle("bold"),
              ))}
              {iconButton("italic", "Italic", <Italic size={16} />, styleActive("italic"), act(() =>
                callbacks.onToggleStyle("italic"),
              ))}
              {iconButton(
                "underline",
                "Underline",
                <Underline size={16} />,
                styleActive("underline"),
                act(() => callbacks.onToggleStyle("underline")),
              )}
              {iconButton(
                "strike",
                "Strikethrough",
                <Strikethrough size={16} />,
                styleActive("strike"),
                act(() => callbacks.onToggleStyle("strike")),
              )}
              {iconButton("code", "Code", <Code size={16} />, styleActive("code"), act(() =>
                callbacks.onToggleStyle("code"),
              ))}
              {iconButton("link", "Link", <Link2 size={16} />, false, act(() =>
                callbacks.onCreateLink(),
              ))}
              {iconButton(
                "textColor",
                strings.textColor,
                <PaintBucket size={16} />,
                palette === "text",
                () => setPalette(palette === "text" ? null : "text"),
              )}
              {iconButton(
                "backgroundColor",
                strings.backgroundColor,
                <Highlighter size={16} />,
                palette === "background",
                () => setPalette(palette === "background" ? null : "background"),
              )}
            </div>
            {palette ? (
              <div className="grid grid-cols-5 gap-[var(--space-1)] px-[var(--space-2)] pb-[var(--space-2)]">
                {COLORS.map((color) => {
                  const activeValue = callbacks.activeStyles[
                    palette === "text" ? "textColor" : "backgroundColor"
                  ];
                  const isActive =
                    color === "default"
                      ? activeValue === undefined || activeValue === "default"
                      : activeValue === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      data-textmenu-item=""
                      title={color === "default" ? strings.colorDefault : color}
                      aria-label={color === "default" ? strings.colorDefault : color}
                      aria-pressed={isActive}
                      onClick={act(() =>
                        palette === "text"
                          ? callbacks.onSetTextColor(color)
                          : callbacks.onSetBackgroundColor(color),
                      )}
                      className={`relative flex h-9 items-center justify-center rounded-[var(--radius-sm)] text-[16px] font-semibold leading-[20px] hover:bg-[var(--bg-hover)] ${
                        isActive ? "bg-[var(--accent-soft)]" : ""
                      }`}
                      style={
                        color === "default"
                          ? { color: "var(--text)" }
                          : palette === "text"
                            ? { color: `var(--block-${color}-text)` }
                            : {
                                color: "var(--text)",
                                background: `var(--block-${color}-bg)`,
                              }
                      }
                    >
                      A
                      {isActive ? (
                        <Check size={12} className="absolute right-1 top-1" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {separator}
          </>
        ) : null}

        {callbacks.hasSelection ? (
          <>{menuItem(strings.backgroundColor, () => undefined, { submenu: "backgroundColor" })}</>
        ) : null}
        {menuItem(strings.align, () => undefined, { submenu: "align" })}
        {callbacks.hasSelection ? (
          <>
            {menuItem(strings.clearFormatting, callbacks.onClearFormat)}
            {separator}
            {menuItem(strings.cut, callbacks.onCut, {
              shortcut: "Ctrl+X",
              disabled: !callbacks.hasSelection,
            })}
            {menuItem(strings.copy, callbacks.onCopy, {
              shortcut: "Ctrl+C",
              disabled: !callbacks.hasSelection,
            })}
            {separator}
          </>
        ) : null}
        {menuItem(strings.paste, callbacks.onPaste, { shortcut: "Ctrl+V" })}
        {menuItem(strings.selectAll, callbacks.onSelectAll, { shortcut: "Ctrl+A" })}
      </div>
    </div>
  );
}
