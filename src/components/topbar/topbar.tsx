import { ChevronLeft, ChevronRight, PanelLeft } from "lucide-react";
import { strings } from "../../strings";
import { Button } from "../ui/button";
import { Tooltip } from "../ui/tooltip";

export type BreadcrumbItem = {
  label: string;
  path: string | null;
};

type Props = {
  breadcrumb: BreadcrumbItem[];
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onToggleSidebar: () => void;
  onNavigate: (path: string) => void;
};

export function Topbar({
  breadcrumb,
  canBack,
  canForward,
  onBack,
  onForward,
  onToggleSidebar,
  onNavigate,
}: Props) {
  const fullPath = breadcrumb.map((item) => item.label).join(" / ");
  const visibleItems =
    breadcrumb.length > 4
      ? [breadcrumb[0]!, { label: "…", path: null }, breadcrumb[breadcrumb.length - 2]!, breadcrumb[breadcrumb.length - 1]!]
      : breadcrumb;

  return (
    <header className="flex h-[var(--topbar-height)] shrink-0 items-center gap-[var(--space-2)] border-b border-[var(--border)] bg-[var(--bg)] px-[var(--space-2)]">
      <Tooltip content={`${strings.toggleSidebar} (Ctrl+\\)`}>
        <Button size="icon" variant="ghost" aria-label={strings.toggleSidebar} onClick={onToggleSidebar}>
          <PanelLeft size={16} />
        </Button>
      </Tooltip>
      <Tooltip content={strings.back}>
        <Button
          size="icon"
          variant="ghost"
          aria-label={strings.back}
          disabled={!canBack}
          className="disabled:text-[var(--text-faint)]"
          onClick={onBack}
        >
          <ChevronLeft size={16} />
        </Button>
      </Tooltip>
      <Tooltip content={strings.forward}>
        <Button
          size="icon"
          variant="ghost"
          aria-label={strings.forward}
          disabled={!canForward}
          className="disabled:text-[var(--text-faint)]"
          onClick={onForward}
        >
          <ChevronRight size={16} />
        </Button>
      </Tooltip>
      <nav
        aria-label="breadcrumb"
        title={fullPath}
        className="flex min-w-0 flex-1 items-center gap-[var(--space-1)] overflow-hidden text-[14px]"
      >
        {visibleItems.map((item, index) => {
          const isLast = index === visibleItems.length - 1;
          return (
            <span key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-[var(--space-1)]">
              {index > 0 ? (
                <ChevronRight size={14} className="shrink-0 text-[var(--text-faint)]" />
              ) : null}
              {item.path && !isLast ? (
                <button
                  type="button"
                  onClick={() => onNavigate(item.path!)}
                  className="truncate rounded-[var(--radius-sm)] px-[var(--space-1)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]"
                >
                  {item.label}
                </button>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={`truncate px-[var(--space-1)] ${
                    isLast ? "font-medium text-[var(--text)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {item.label}
                </span>
              )}
            </span>
          );
        })}
      </nav>
    </header>
  );
}
