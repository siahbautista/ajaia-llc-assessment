import { z } from "zod";

const JSON_WRAPPER_HEADROOM_BYTES = 16 * 1024;
export const MAX_CONTENT_BYTES = 1024 * 1024 + JSON_WRAPPER_HEADROOM_BYTES;

const markSchema = z.strictObject({
  type: z.enum(["bold", "italic", "underline"]),
});

const textNode = z.strictObject({
  type: z.literal("text"),
  text: z.string().min(1),
  marks: z.array(markSchema).optional(),
});

const hardBreakNode = z.strictObject({ type: z.literal("hardBreak") });

const inlineNode = z.union([textNode, hardBreakNode]);

const paragraphNode = z.strictObject({
  type: z.literal("paragraph"),
  content: z.array(inlineNode).optional(),
});

const headingNode = z.strictObject({
  type: z.literal("heading"),
  attrs: z.strictObject({
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  }),
  content: z.array(inlineNode).optional(),
});

type Mark = z.infer<typeof markSchema>;
type TextNode = z.infer<typeof textNode>;
type InlineNode = TextNode | { type: "hardBreak" };
type ParagraphNode = { type: "paragraph"; content?: InlineNode[] };
type HeadingNode = {
  type: "heading";
  attrs: { level: 1 | 2 | 3 };
  content?: InlineNode[];
};
type ListItemNode = {
  type: "listItem";
  content: (ParagraphNode | ListNode)[];
};
type ListNode = {
  type: "bulletList" | "orderedList";
  attrs?: { start?: number; type?: OrderedListStyle | null };
  content: ListItemNode[];
};
const orderedListStyles = ["1", "a", "A", "i", "I"] as const;
type OrderedListStyle = (typeof orderedListStyles)[number];
type BlockNode = ParagraphNode | HeadingNode | ListNode;

const listItemNode: z.ZodType<ListItemNode> = z.lazy(() =>
  z.strictObject({
    type: z.literal("listItem"),
    content: z.array(z.union([paragraphNode, listNode])).min(1),
  }),
);

const listNode: z.ZodType<ListNode> = z.lazy(() =>
  z.strictObject({
    type: z.enum(["bulletList", "orderedList"]),
    attrs: z
      .strictObject({
        start: z.number().int().optional(),
        type: z.enum(orderedListStyles).nullable().optional(),
      })
      .optional(),
    content: z.array(listItemNode).min(1),
  }),
);

const blockNode: z.ZodType<BlockNode> = z.lazy(() =>
  z.union([paragraphNode, headingNode, listNode]),
);

const docSchema = z.strictObject({
  type: z.literal("doc"),
  content: z.array(blockNode).min(1),
});

export type Content = z.infer<typeof docSchema>;
export type { Mark };

function withinSizeCap(value: unknown): boolean {
  try {
    const json = JSON.stringify(value);
    return (
      json !== undefined &&
      new TextEncoder().encode(json).length <= MAX_CONTENT_BYTES
    );
  } catch {
    return false;
  }
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_NODE_DEPTH = 20;
// Iterative so hostile nesting cannot overflow the stack; stops at the limit.
function withinDepthCap(value: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [
    { node: value, depth: 1 },
  ];
  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    if (typeof node !== "object" || node === null) continue;
    if (depth > MAX_NODE_DEPTH) return false;
    const children = (node as { content?: unknown }).content;
    if (Array.isArray(children)) {
      for (const child of children) stack.push({ node: child, depth: depth + 1 });
    }
  }
  return true;
}
export const contentSchema = z
  .unknown()
  .refine(withinDepthCap, { message: "Document is nested too deeply" })
  .refine(withinSizeCap, { message: "Document exceeds the 1 MB size limit" })
  .pipe(docSchema);

export const EMPTY_CONTENT: Content = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export function parseContent(input: unknown): Content {
  return contentSchema.parse(input);
}

export function safeParseContent(input: unknown) {
  return contentSchema.safeParse(input);
}
