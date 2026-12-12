import "@blocknote/react/style.css";
import { BlockNoteViewRaw as BlockNoteView, useCreateBlockNote } from "@blocknote/react";
import { TextSelection } from "prosemirror-state";
import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { mapInvokeError } from "../../lib/invoke";
import { serializeBlocksToMarkdown } from "../../lib/markdown/from-blocks";
import { parseMarkdownToBlocks } from "../../lib/markdown/to-blocks";
import type { BlockLike } from "../../lib/markdown/blocks";
import { strings } from "../../strings";
import { usePageStore } from "../../stores/page-store";
import { useSettingsStore } from "../../stores/settings-store";
import { useUiStore } from "../../stores/ui-store";
import { useVaultStore } from "../../stores/vault-store";
import type { TreeNode } from "../../lib/types";
import { TextContextMenu } from "./text-context-menu";

type Props = {
  active: TreeNode;
  onPathChanged: (node: TreeNode) => void;
};

export function PageEditor({ active, onPathChanged }: Props) {
  const loadPage = usePageStore((s) => s.loadPage);
  const meta = usePageStore((s) => s.meta);
  const path = usePageStore((s) => s.path);
  const pushToast = useUiStore((s) => s.pushToast);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const fallback = active.name.replace(/\.(md|txt)$/i, "");
    void loadPage(active.path, fallback)
      .then(() => {
        if (!cancelled) {
          setLoaded(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast(mapInvokeError(err), "danger");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active.path, active.name, loadPage, pushToast]);

  if (!loaded || !meta || path !== active.path) {
    return <div className="h-full" />;
  }

  return <PageEditorInner key={active.path} active={active} onPathChanged={onPathChanged} />;
}

function PageEditorInner({ active, onPathChanged }: Props) {
  const meta = usePageStore((s) => s.meta);
  const body = usePageStore((s) => s.body);
  const setBody = usePageStore((s) => s.setBody);
  const renameTitleInStore = usePageStore((s) => s.renameTitle);
  const focusTitle = usePageStore((s) => s.focusTitle);
  const clearFocusTitle = usePageStore((s) => s.clearFocusTitle);
  const spellcheckLanguage = useSettingsStore((s) => s.settings.spellcheck_language);
  const themePreference = useSettingsStore((s) => s.settings.theme);
  const renameNode = useVaultStore((s) => s.renameNode);
  const pushToast = useUiStore((s) => s.pushToast);
  const [titleDraft, setTitleDraft] = useState(meta?.title ?? active.name);
  const [textMenu, setTextMenu] = useState<{
    x: number;
    y: number;
    hasSelection: boolean;
    activeStyles: Record<string, unknown>;
    currentBlockType: string;
    currentAlignment: string;
  } | null>(null);
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null);
  const pasteTargetRef = useRef<
    | { kind: "selection"; from: number; to: number }
    | { kind: "position"; pos: number }
    | { kind: "empty" }
    | null
  >(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skipFirstChange = useRef(true);

  const editor = useCreateBlockNote({
    initialContent: parseMarkdownToBlocks(body) as never,
    placeholders: {
      paragraph: "",
    },
  });

  useEffect(() => {
    if (focusTitle) {
      titleRef.current?.focus();
      titleRef.current?.select();
      clearFocusTitle();
    }
  }, [focusTitle, clearFocusTitle]);

  useEffect(() => {
    const editable = containerRef.current?.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    if (editable) {
      editable.setAttribute(
        "spellcheck",
        spellcheckLanguage === "off" ? "false" : "true",
      );
      editable.setAttribute(
        "lang",
        spellcheckLanguage === "indonesian" ? "id" : "en",
      );
    }
  }, [spellcheckLanguage, meta]);

  if (!meta) {
    return <div className="h-full" />;
  }

  const commitTitle = async (focusEditorAfter: boolean) => {
    const trimmed = titleDraft.trim() || strings.untitled;
    if (trimmed !== meta.title) {
      try {
        const node = await renameNode(active.path, trimmed);
        await renameTitleInStore(node.path);
        onPathChanged(node);
      } catch (err) {
        pushToast(mapInvokeError(err), "danger");
        setTitleDraft(meta.title);
        return;
      }
    }
    if (focusEditorAfter) {
      editor.focus();
    }
  };

  const fontFamily =
    meta.font === "serif"
      ? "var(--font-serif)"
      : meta.font === "mono"
        ? "var(--font-mono)"
        : "var(--font-sans)";

  const createLinkFromSelection = () => {
    if (editor.getSelectedText().trim().length === 0) {
      return;
    }
    const url = window.prompt(strings.enterLinkUrl);
    if (url) {
      editor.createLink(url);
    }
  };

  const deleteSelection = () => {
    const view = editor.prosemirrorView;
    const { from, to } = view.state.selection;
    if (from !== to) {
      view.dispatch(view.state.tr.delete(from, to));
    }
  };

  const copySelection = async (): Promise<boolean> => {
    const text = editor.getSelectedText();
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      pushToast(strings.ioError, "danger");
      return false;
    }
  };

  const restoreSelection = () => {
    const saved = savedSelectionRef.current;
    if (!saved) {
      return;
    }
    const view = editor.prosemirrorView;
    editor.focus();
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, saved.from, saved.to),
      ),
    );
  };

  const focusEmptyAreaEnd = () => {
    const doc = editor.document;
    const last = doc[doc.length - 1];
    if (!last) {
      return;
    }
    const lastText =
      Array.isArray(last.content)
        ? last.content
            .map((node) =>
              node.type === "text" ? node.text : node.content.map((item) => item.text).join(""),
            )
            .join("")
        : "";
    if (last.type === "paragraph" && lastText.trim() === "") {
      editor.setTextCursorPosition(last.id, "end");
    } else {
      const inserted = editor.insertBlocks(
        [{ type: "paragraph", content: [] } as never],
        last.id,
        "after",
      );
      const created = inserted[inserted.length - 1];
      if (created) {
        editor.setTextCursorPosition(created.id, "end");
      }
    }
    editor.focus();
  };

  const pastePlainText = (text: string, range?: { from: number; to: number }) => {
    const view = editor.prosemirrorView;
    editor.focus();
    if (range) {
      const docSize = view.state.doc.content.size;
      const from = Math.max(0, Math.min(range.from, docSize));
      const to = Math.max(from, Math.min(range.to, docSize));
      view.dispatch(
        view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)),
      );
    }
    editor.insertInlineContent(text as never);
  };

  const pasteFromClipboard = async () => {
    editor.focus();
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      pushToast(strings.ioError, "danger");
      return;
    }
    if (!text) {
      pushToast(strings.ioError, "danger");
      return;
    }
    const target = pasteTargetRef.current;
    if (target?.kind === "empty") {
      focusEmptyAreaEnd();
      editor.insertInlineContent(text as never);
      return;
    }
    pastePlainText(
      text,
      target?.kind === "selection"
        ? { from: target.from, to: target.to }
        : target?.kind === "position"
          ? { from: target.pos, to: target.pos }
          : undefined,
    );
  };

  const touchedBlockIds = (): string[] => {
    const view = editor.prosemirrorView;
    const { from, to } = view.state.selection;
    const ids: string[] = [];
    view.state.doc.nodesBetween(from, to, (node) => {
      const id = (node.attrs as { id?: string } | undefined)?.id;
      if (id && !ids.includes(id)) {
        ids.push(id);
      }
      return true;
    });
    if (ids.length === 0) {
      const current = editor.getTextCursorPosition().block.id;
      if (current) {
        ids.push(current);
      }
    }
    return ids;
  };

  return (
    <div
      ref={containerRef}
      className="min-h-full"
      style={{
        fontFamily,
        fontSize: meta.small_text ? "var(--body-small)" : "var(--body-size)",
      }}
      onKeyDownCapture={(event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) {
          return;
        }
        if (event.code === "KeyS" && event.shiftKey) {
          event.preventDefault();
          editor.toggleStyles({ strike: true } as never);
        } else if (event.code === "KeyE" && !event.shiftKey) {
          event.preventDefault();
          editor.toggleStyles({ code: true } as never);
        } else if (event.code === "KeyK" && !event.shiftKey) {
          event.preventDefault();
          if (editor.getSelectedText().trim().length === 0) {
            return;
          }
          const url = window.prompt(strings.enterLinkUrl);
          if (url) {
            editor.createLink(url);
          }
        }
      }}
      onContextMenu={(event) => {
        const target = event.target as HTMLElement;
        const editorElement = containerRef.current?.querySelector(".bn-editor");
        const inEditor = editorElement?.contains(target) ?? false;
        const inEmptyArea =
          target === event.currentTarget ||
          (target.closest('[data-editor-empty-area="true"]') !== null &&
            target.closest(".bn-block-content") === null &&
            target.tagName !== "INPUT");
        if (!inEditor && !inEmptyArea) {
          return;
        }
        if (
          !inEditor &&
          (target.tagName === "INPUT" ||
            target.closest("button") !== null ||
            target.closest('[role="menu"]') !== null ||
            target.closest('[role="listbox"]') !== null)
        ) {
          return;
        }
        event.preventDefault();
        const view = editor.prosemirrorView;
        view.focus();
        const posInfo = view.posAtCoords({ left: event.clientX, top: event.clientY });
        pasteTargetRef.current = { kind: "empty" };
        if (posInfo && inEditor) {
          const pos = posInfo.pos;
          const selection = view.state.selection;
          const from = Math.min(selection.from, selection.to);
          const to = Math.max(selection.from, selection.to);
          const inside = pos >= from && pos <= to;
          pasteTargetRef.current =
            inside && !selection.empty
              ? { kind: "selection", from, to }
              : { kind: "position", pos };
          if (selection.empty || !inside) {
            const resolved = view.state.doc.resolve(pos);
            const parent = resolved.parent;
            if (parent.isTextblock) {
              const parentStart = resolved.start();
              const offset = pos - parentStart;
              const wordRegex = /[\w]+/g;
              let match: RegExpExecArray | null;
              while ((match = wordRegex.exec(parent.textContent)) !== null) {
                if (offset >= match.index && offset <= match.index + match[0].length) {
                  const start = parentStart + match.index;
                  view.dispatch(
                    view.state.tr.setSelection(
                      TextSelection.create(view.state.doc, start, start + match[0].length),
                    ),
                  );
                  break;
                }
              }
            }
          }
        }
        const selection = view.state.selection;
        savedSelectionRef.current = { from: selection.from, to: selection.to };
        const block = editor.getTextCursorPosition().block as unknown as {
          type: string;
          props?: Record<string, unknown>;
        };
        setTextMenu({
          x: event.clientX,
          y: event.clientY,
          hasSelection: !selection.empty,
          activeStyles: editor.getActiveStyles() as unknown as Record<string, unknown>,
          currentBlockType:
            block.type === "heading"
              ? `heading:${String(block.props?.level ?? 1)}`
              : block.type,
          currentAlignment: String(block.props?.textAlignment ?? "left"),
        });
      }}
      onPaste={(event) => {
        const editorElement = containerRef.current?.querySelector(".bn-editor");
        if (!editorElement?.contains(event.target as Node)) {
          return;
        }
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain");
        if (text) {
          pastePlainText(text);
        }
      }}
      onMouseDown={(event) => {
        const target = event.target as HTMLElement;
        const inEmptyArea =
          target === event.currentTarget ||
          (target.closest('[data-editor-empty-area="true"]') !== null &&
            target.closest(".bn-block-content") === null &&
            target.tagName !== "INPUT");
        if (inEmptyArea) {
          focusEmptyAreaEnd();
        }
      }}
    >
      <div
        data-editor-empty-area="true"
        className="w-full"
        style={{
          paddingLeft: 48,
          paddingRight: 48,
          paddingTop: 48,
          paddingBottom: "25vh",
          maxWidth: meta.full_width ? undefined : 708,
          marginLeft: meta.full_width ? undefined : "auto",
          marginRight: meta.full_width ? undefined : "auto",
        }}
      >
        <input
          ref={titleRef}
          value={titleDraft}
          onChange={(event) => setTitleDraft(event.target.value)}
          onBlur={() => void commitTitle(false)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void commitTitle(true);
            }
          }}
          placeholder={strings.untitled}
          spellCheck={spellcheckLanguage !== "off"}
          lang={spellcheckLanguage === "indonesian" ? "id" : "en"}
          className="mb-[var(--space-4)] w-full border-none bg-transparent text-[40px] font-bold leading-tight text-[var(--text)] outline-none placeholder:text-[var(--text-faint)]"
        />
        <BlockNoteView
          editor={editor}
          formattingToolbar={!textMenu}
          theme={themePreference === "light" ? "light" : "dark"}
          className="min-h-[calc(100vh-220px)]"
          onChange={(instance) => {
            if (skipFirstChange.current) {
              skipFirstChange.current = false;
              return;
            }
            const markdown = serializeBlocksToMarkdown(
              instance.document as unknown as BlockLike[],
            );
            setBody(markdown);
          }}
        />
      </div>
      {textMenu ? (
        <TextContextMenu
          x={textMenu.x}
          y={textMenu.y}
          hasSelection={textMenu.hasSelection}
          activeStyles={textMenu.activeStyles}
          currentBlockType={textMenu.currentBlockType}
          currentAlignment={textMenu.currentAlignment}
          onClose={() => setTextMenu(null)}
          onToggleStyle={(key) => {
            restoreSelection();
            editor.toggleStyles({ [key]: true } as never);
          }}
          onSetTextColor={(color) => {
            restoreSelection();
            editor.addStyles({ textColor: color } as never);
          }}
          onSetBackgroundColor={(color) => {
            restoreSelection();
            editor.addStyles({ backgroundColor: color } as never);
          }}
          onCreateLink={() => {
            restoreSelection();
            createLinkFromSelection();
          }}
          onAlign={(position) => {
            restoreSelection();
            for (const id of touchedBlockIds()) {
              editor.updateBlock(id, {
                props: { textAlignment: position },
              } as never);
            }
          }}
          onClearFormat={() => {
            restoreSelection();
            while (editor.getSelectedLinkUrl()) {
              editor.deleteLink();
            }
            editor.removeStyles({
              bold: true,
              italic: true,
              underline: true,
              strike: true,
              code: true,
              textColor: "default",
              backgroundColor: "default",
            } as never);
          }}
          onCut={() => {
            restoreSelection();
            void copySelection().then((success) => {
              if (success) {
                restoreSelection();
                deleteSelection();
              }
            });
          }}
          onCopy={() => {
            restoreSelection();
            void copySelection();
          }}
          onPaste={() => {
            void pasteFromClipboard();
          }}
          onSelectAll={() => {
            editor.focus();
            const selection = window.getSelection();
            selection?.selectAllChildren(editor.prosemirrorView.dom);
          }}
        />
      ) : null}
    </div>
  );
}

export class PageEditorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.setState({ failed: true });
  }

  render() {
    return this.state.failed ? <div className="h-full" /> : this.props.children;
  }
}
