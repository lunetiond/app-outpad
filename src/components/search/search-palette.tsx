import { useEffect, useMemo, useRef, useState } from "react";
import { strings } from "../../strings";
import { useSettingsStore } from "../../stores/settings-store";
import { useVaultStore, findTreeNode } from "../../stores/vault-store";
import type { TreeNode } from "../../lib/types";
import { Input } from "../ui/input";

export type SearchAnchor = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type Props = {
  open: boolean;
  anchor: SearchAnchor | null;
  onClose: () => void;
  onOpenNode: (node: TreeNode) => void;
};

function flattenFiles(nodes: TreeNode[]): TreeNode[] {
  const result: TreeNode[] = [];
  for (const node of nodes) {
    if (node.is_dir) {
      result.push(...flattenFiles(node.children));
    } else {
      result.push(node);
    }
  }
  return result;
}

export function SearchPalette({ open, anchor, onClose, onOpenNode }: Props) {
  const tree = useVaultStore((s) => s.tree);
  const favorites = useVaultStore((s) => s.favorites);
  const lastOpenedPath = useSettingsStore((s) => s.settings.last_opened_path);
  const [query, setQuery] = useState("");
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setQuery("");
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    if (!rendered) {
      return;
    }
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  useEffect(() => {
    if (!rendered) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rendered, onClose]);

  const results = useMemo(() => {
    const files = flattenFiles(tree);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      const recent = lastOpenedPath ? findTreeNode(tree, lastOpenedPath) : null;
      const seen = new Set<string>();
      const initial: TreeNode[] = [];
      for (const node of [recent, ...favorites.filter((item) => !item.is_dir)]) {
        if (node && !seen.has(node.path)) {
          seen.add(node.path);
          initial.push(node);
        }
      }
      return initial;
    }
    return files.filter((node) => node.name.toLowerCase().includes(trimmed));
  }, [tree, favorites, lastOpenedPath, query]);

  if (!rendered) {
    return null;
  }

  const left = anchor ? Math.max(8, Math.min(anchor.left, window.innerWidth - 448)) : 8;
  const top = anchor ? anchor.top + anchor.height + 8 : 92;

  const openFirst = () => {
    const first = results[0];
    if (first) {
      onOpenNode(first);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[60]" onMouseDown={() => onClose()}>
      <div
        role="dialog"
        aria-modal="false"
        aria-label={strings.search}
        onMouseDown={(event) => event.stopPropagation()}
        className={`fixed overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-menu)] ${
          closing
            ? "animate-[popover-out_100ms_ease-in_forwards]"
            : "animate-[popover-in_160ms_ease-out]"
        }`}
        style={{
          left,
          top,
          width: "min(430px, 92vw)",
          transformOrigin: "center",
        }}
      >
        <div className="p-[var(--space-3)]">
          <Input
            className="focus:border-[var(--accent)]"
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                openFirst();
              }
            }}
            placeholder={strings.searchPlaceholder}
          />
          <div className="mt-[var(--space-2)] flex max-h-[320px] flex-col overflow-y-auto">
            {results.map((node) => (
              <button
                key={node.path}
                type="button"
                onClick={() => {
                  onOpenNode(node);
                  onClose();
                }}
                className="flex h-8 items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] px-[var(--space-2)] text-left text-[14px] hover:bg-[var(--bg-hover)]"
              >
                <span className="min-w-0 flex-1 truncate">
                  {node.name.replace(/\.(md|txt)$/i, "")}
                </span>
                <span className="truncate text-[12px] text-[var(--text-muted)]">{node.path}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
