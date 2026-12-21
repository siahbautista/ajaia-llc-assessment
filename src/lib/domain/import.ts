import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import {
  EMPTY_CONTENT,
  MAX_CONTENT_BYTES,
  MAX_NODE_DEPTH,
  MAX_TITLE_LENGTH,
  parseContent,
} from "./content";
import type { Content, Mark } from "./content";

export const MAX_UPLOAD_BYTES = 1024 * 1024;
const ACCEPTED_EXTENSION = /\.(txt|md)$/i;

export class ContentTooLargeError extends Error {
  constructor() {
    super("Converted document exceeds the 1 MB content limit");
    this.name = "ContentTooLargeError";
  }
}
function assertWithinContentCap(doc: unknown): void {
  if (new TextEncoder().encode(JSON.stringify(doc)).length > MAX_CONTENT_BYTES) {
    throw new ContentTooLargeError();
  }
}
export type UploadRejection = "unsupported_type" | "too_large";

export function validateUpload(
  name: string,
  size: number,
): UploadRejection | null {
  if (!ACCEPTED_EXTENSION.test(name)) return "unsupported_type";
  if (!(size <= MAX_UPLOAD_BYTES)) return "too_large";
  return null;
}

export function titleFromFilename(name: string): string {
  const base = name.slice(Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\")) + 1);
  const withoutExtension = base.replace(/\.[^.]*$/, "");
  const capped = Array.from(withoutExtension.trim())
    .slice(0, MAX_TITLE_LENGTH)
    .join("")
    .trim();
  return capped === "" ? "Untitled" : capped;
}

type Block = Content["content"][number];
type Inline = NonNullable<Extract<Block, { type: "paragraph" }>["content"]>[number];

export function textToContent(text: string): Content {
  const blocks: Block[] = [];
  const normalised = text.replace(/\r\n?/g, "\n");
  for (const raw of normalised.split(/\n(?:[ \t]*\n)+/)) {
    const block = raw
      .replace(/^(?:[ \t]*\n)+/, "")
      .replace(/(?:\n[ \t]*)+$/, "");
    if (block.trim() === "") continue;
    const content: Inline[] = [];
    block.split("\n").forEach((line, index) => {
      if (index > 0) content.push({ type: "hardBreak" });
      if (line !== "") content.push({ type: "text", text: line });
    });
    blocks.push({ type: "paragraph", content });
  }
  if (blocks.length === 0) return EMPTY_CONTENT;
  const doc = { type: "doc" as const, content: blocks };
  assertWithinContentCap(doc);
  return doc;
}

const ALLOWED_TAGS = ["p", "h1", "h2", "h3", "ul", "ol", "li", "strong", "em", "u", "br"];

export function markdownToHtml(md: string): string {
  const html = marked.parse(md, { async: false, gfm: true });
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    allowedSchemes: [],
    allowProtocolRelative: false,
    transformTags: { h4: "h3", h5: "h3", h6: "h3" },
  });
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
};

function decodeText(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot);/g, (entity) => ENTITIES[entity]);
}

const TOKEN = /<(\/?)([a-z0-9]+)\s*\/?>|([^<]+)/gi;
const MARK_TAGS: Record<string, Mark["type"]> = {
  strong: "bold",
  em: "italic",
  u: "underline",
};

type ListType = "bulletList" | "orderedList";
type ListNode = { type: ListType; content: ItemNode[] };
type ItemNode = { type: "listItem"; content: (ParagraphNode | ListNode)[] };
type ParagraphNode = { type: "paragraph"; content?: Inline[] };
type HeadingNode = {
  type: "heading";
  attrs: { level: 1 | 2 | 3 };
  content?: Inline[];
};

type Frame =
  | { kind: "doc"; blocks: Block[] }
  | { kind: "list"; node: ListNode; nested: boolean }
  | { kind: "item"; node: ItemNode };

// Each list level adds a list and a listItem node, and the text sits two
// levels below its paragraph's item. Deeper lists are hoisted into this level.
const MAX_LIST_LEVELS = Math.floor((MAX_NODE_DEPTH - 3) / 2);

// The input must be sanitizeHtml output restricted to ALLOWED_TAGS: no
// attributes, balanced tags, only the four escapes decoded below.
export function htmlToContent(html: string): Content {
  const root: Frame = { kind: "doc", blocks: [] };
  const stack: Frame[] = [root];
  const marks = { bold: 0, italic: 0, underline: 0 };
  let inline: (ParagraphNode | HeadingNode) | null = null;
  let listLevels = 0;

  const top = () => stack[stack.length - 1];

  const closeInline = () => {
    if (!inline) return;
    const nodes = inline.content ?? [];
    const last = nodes[nodes.length - 1];
    if (last?.type === "text") {
      last.text = last.text.trimEnd();
      if (last.text === "") nodes.pop();
    }
    const finished = inline;
    inline = null;
    if (nodes.length === 0) return;
    finished.content = nodes;
    const frame = top();
    if (frame.kind === "doc") frame.blocks.push(finished);
    else if (frame.kind === "item") {
      frame.node.content.push(
        finished.type === "heading"
          ? { type: "paragraph", content: finished.content }
          : finished,
      );
    }
  };

  const openInline = (heading?: 1 | 2 | 3) => {
    closeInline();
    inline = heading
      ? { type: "heading", attrs: { level: heading }, content: [] }
      : { type: "paragraph", content: [] };
  };

  const activeMarks = (): Mark[] =>
    (["bold", "italic", "underline"] as const)
      .filter((type) => marks[type] > 0)
      .map((type) => ({ type }));

  const addText = (raw: string) => {
    const text = decodeText(raw).replace(/\s+/g, " ");
    if (!inline) {
      if (text.trim() === "") return;
      openInline();
    }
    const target = inline!;
    const nodes = target.content!;
    const value = nodes.length === 0 ? text.trimStart() : text;
    if (value === "") return;
    const active = activeMarks();
    nodes.push(
      active.length > 0
        ? { type: "text", text: value, marks: active }
        : { type: "text", text: value },
    );
  };

  const closeItem = () => {
    closeInline();
    if (top().kind !== "item") return;
    const frame = stack.pop() as Extract<Frame, { kind: "item" }>;
    if (frame.node.content.length === 0) frame.node.content.push({ type: "paragraph" });
  };

  const closeList = () => {
    closeInline();
    if (top().kind === "item") closeItem();
    if (top().kind !== "list") return;
    const frame = stack.pop() as Extract<Frame, { kind: "list" }>;
    if (!frame.nested) {
      listLevels -= 1;
      if (frame.node.content.length > 0) attachBlock(frame.node);
    }
  };

  const attachBlock = (node: ListNode) => {
    const parent = top();
    if (parent.kind === "doc") parent.blocks.push(node);
    else if (parent.kind === "item") parent.node.content.push(node);
  };

  const openList = (type: ListType) => {
    closeInline();
    const parent = top();
    if (parent.kind === "item" && listLevels >= MAX_LIST_LEVELS) {
      const owner = stack[stack.length - 2];
      if (owner.kind === "list") {
        stack.push({ kind: "list", node: owner.node, nested: true });
        return;
      }
    }
    listLevels += 1;
    stack.push({ kind: "list", node: { type, content: [] }, nested: false });
  };

  const openItem = () => {
    closeInline();
    if (top().kind === "item") closeItem();
    const frame = top();
    if (frame.kind !== "list") return;
    const node: ItemNode = { type: "listItem", content: [] };
    frame.node.content.push(node);
    stack.push({ kind: "item", node });
  };

  for (const match of html.matchAll(TOKEN)) {
    const [, closing, tag, text] = match;
    if (text !== undefined) {
      addText(text);
      continue;
    }
    const name = tag.toLowerCase();
    const isClosing = closing === "/";
    if (name in MARK_TAGS) {
      const type = MARK_TAGS[name];
      marks[type] = Math.max(0, marks[type] + (isClosing ? -1 : 1));
    } else if (name === "br") {
      if (!isClosing) {
        if (!inline) openInline();
        inline!.content!.push({ type: "hardBreak" });
      }
    } else if (name === "p" || /^h[1-3]$/.test(name)) {
      if (isClosing) closeInline();
      else openInline(name === "p" ? undefined : (Number(name[1]) as 1 | 2 | 3));
    } else if (name === "ul" || name === "ol") {
      if (isClosing) closeList();
      else openList(name === "ul" ? "bulletList" : "orderedList");
    } else if (name === "li") {
      if (isClosing) closeItem();
      else openItem();
    }
  }
  while (stack.length > 1) {
    if (top().kind === "item") closeItem();
    else closeList();
  }
  closeInline();

  if (root.blocks.length === 0) return EMPTY_CONTENT;
  const doc = { type: "doc", content: root.blocks };
  assertWithinContentCap(doc);
  return parseContent(doc);
}

export function markdownToContent(md: string): Content {
  return htmlToContent(markdownToHtml(md));
}
