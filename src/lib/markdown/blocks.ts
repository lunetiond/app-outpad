import type { Inline } from "./inline";

export type TableCellLike = {
  type: "tableCell";
  props?: Record<string, unknown>;
  content: Inline[];
};

export type TableRowLike = {
  cells: TableCellLike[];
};

export type TableContentLike = {
  type: "tableContent";
  rows: TableRowLike[];
};

export type BlockLike = {
  id?: string;
  type: string;
  props?: Record<string, unknown>;
  content?: Inline[] | TableContentLike | string;
  children?: BlockLike[];
};

export function stringProp(block: BlockLike, key: string): string | undefined {
  const value = block.props?.[key];
  return typeof value === "string" ? value : undefined;
}
