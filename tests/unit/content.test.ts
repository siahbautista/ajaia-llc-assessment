import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  MAX_CONTENT_BYTES,
  MAX_NODE_DEPTH,
  parseContent,
  safeParseContent,
} from "@/lib/domain/content";

const markArb = fc.record({ type: fc.constantFrom("bold", "italic", "underline") });
const textArb = fc.record(
  {
    type: fc.constant("text"),
    text: fc.string({ minLength: 1, maxLength: 30 }),
    marks: fc.array(markArb, { maxLength: 3 }),
  },
  { requiredKeys: ["type", "text"] },
);
const inlineArb = fc.oneof(textArb, fc.constant({ type: "hardBreak" }));
const inlinesArb = fc.array(inlineArb, { maxLength: 4 });
const paragraphArb = fc.record(
  { type: fc.constant("paragraph"), content: inlinesArb },
  { requiredKeys: ["type"] },
);
const headingArb = fc.record(
  {
    type: fc.constant("heading"),
    attrs: fc.record({ level: fc.constantFrom(1, 2, 3) }),
    content: inlinesArb,
  },
  { requiredKeys: ["type", "attrs"] },
);
const listArb = fc.letrec((tie) => ({
  list: fc.record(
    {
      type: fc.constantFrom("bulletList", "orderedList"),
      attrs: fc.record({ start: fc.integer({ min: 1, max: 99 }) }, { requiredKeys: [] }),
      content: fc.array(tie("item"), { minLength: 1, maxLength: 3 }),
    },
    { requiredKeys: ["type", "content"] },
  ),
  item: fc.record({
    type: fc.constant("listItem"),
    content: fc.array(
      fc.oneof({ maxDepth: 2 }, paragraphArb, tie("list")),
      { minLength: 1, maxLength: 3 },
    ),
  }),
})).list;
const docArb = fc.record({
  type: fc.constant("doc"),
  content: fc.array(fc.oneof(paragraphArb, headingArb, listArb), {
    minLength: 1,
    maxLength: 5,
  }),
});

const nestedList = (levels: number): unknown => {
  let list: unknown = {
    type: "bulletList",
    content: [{ type: "listItem", content: [{ type: "paragraph" }] }],
  };
  for (let i = 1; i < levels; i++) {
    list = {
      type: "bulletList",
      content: [{ type: "listItem", content: [list] }],
    };
  }
  return { type: "doc", content: [list] };
};

describe("content", () => {
  it("accepts the ordered list attrs Tiptap emits", () => {
    const item = {
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
    };
    const doc = (attrs: unknown) => ({
      type: "doc",
      content: [{ type: "orderedList", attrs, content: [item] }],
    });
    expect(safeParseContent(doc({ start: 1, type: null })).success).toBe(true);
    expect(safeParseContent(doc({ start: 3, type: "a" })).success).toBe(true);
    expect(safeParseContent(doc({ start: 1, type: "disc" })).success).toBe(false);
  });

  // Feature: docshare-app, Property 6: Content round trip
  // Validates: Requirements 3.3, 3.4
  it("Feature: docshare-app, Property 6: Content round trip", () => {
    fc.assert(
      fc.property(docArb, (doc) => {
        const parsed = parseContent(doc);
        expect(parsed).toEqual(doc);
        expect(JSON.parse(JSON.stringify(parsed))).toEqual(parsed);
        expect(parseContent(JSON.parse(JSON.stringify(parsed)))).toEqual(doc);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 6: Content round trip
  it("Feature: docshare-app, Property 6: Content round trip - non-docs fail", () => {
    const base = { type: "doc", content: [{ type: "paragraph" }] };
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.integer(),
          fc.constant(null),
          fc.constant(undefined),
          fc.array(fc.anything()),
          fc.constant("<p>hello</p>"),
          fc.constant({ type: "doc", content: [] }),
          fc.constant({ type: "doc", content: [{ type: "image" }] }),
          fc.constant({
            type: "doc",
            content: [
              { type: "heading", attrs: { level: 4 }, content: [] },
            ],
          }),
          fc.constant({ ...base, extra: 1 }),
          fc.constant({ type: "paragraph" }),
        ),
        (value) => {
          expect(safeParseContent(value).success).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("rejects content over 1 MiB", () => {
    const big = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "a".repeat(MAX_CONTENT_BYTES) }],
        },
      ],
    };
    expect(safeParseContent(big).success).toBe(false);
  });

  it("rejects 5000-level nested lists without throwing", () => {
    expect(() => safeParseContent(nestedList(5000))).not.toThrow();
    expect(safeParseContent(nestedList(5000)).success).toBe(false);
  });

  it("accepts nesting within the depth limit and rejects beyond it", () => {
    expect(safeParseContent(nestedList(3)).success).toBe(true);
    expect(safeParseContent(nestedList(MAX_NODE_DEPTH)).success).toBe(false);
  });
});
