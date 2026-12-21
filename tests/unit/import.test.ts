import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_CONTENT_BYTES, parseContent } from "@/lib/domain/content";
import {
  ContentTooLargeError,
  MAX_UPLOAD_BYTES,
  htmlToContent,
  markdownToContent,
  markdownToHtml,
  textToContent,
  titleFromFilename,
  validateUpload,
} from "@/lib/domain/import";

const runs = { numRuns: 150 };
const ALLOWED = new Set(["p", "h1", "h2", "h3", "ul", "ol", "li", "strong", "em", "u", "br"]);

// Base names without path separators or leading/trailing whitespace; may contain dots.
const baseArb = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((s) => !/[/\\]/.test(s) && s === s.trim() && s.length > 0);
const extArb = fc
  .constantFrom("txt", "md")
  .chain((e) => fc.constantFrom(e, e.toUpperCase(), e[0].toUpperCase() + e.slice(1)));

describe("Feature: docshare-app, Property 10: Upload validation", () => {
  it("accepts exactly .txt/.md names within 1 MB, rejects the rest with a reason", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ maxLength: 30 }),
          fc.tuple(baseArb, extArb).map(([b, e]) => `${b}.${e}`),
          fc.tuple(baseArb, fc.constantFrom("pdf", "docx", "md.exe", "txt ", "")).map(([b, e]) => `${b}.${e}`),
        ),
        fc.oneof(
          fc.integer({ min: 0, max: MAX_UPLOAD_BYTES + 10 }),
          fc.constantFrom(0, MAX_UPLOAD_BYTES, MAX_UPLOAD_BYTES + 1, NaN),
        ),
        (name, size) => {
          const result = validateUpload(name, size);
          const okType = /\.(txt|md)$/i.test(name);
          const okSize = size <= MAX_UPLOAD_BYTES;
          if (okType && okSize) expect(result).toBeNull();
          else expect(["unsupported_type", "too_large"]).toContain(result);
        },
      ),
      runs,
    );
  });

  it("derives the title as the name without its extension", () => {
    fc.assert(
      fc.property(baseArb, extArb, (base, ext) => {
        const name = `${base}.${ext}`;
        expect(validateUpload(name, 10)).toBeNull();
        expect(titleFromFilename(name)).toBe(base);
      }),
      runs,
    );
  });

  it("strips directories and falls back to Untitled", () => {
    expect(titleFromFilename("a/b/notes.md")).toBe("notes");
    expect(titleFromFilename("C:\\docs\\plan.TXT")).toBe("plan");
    expect(titleFromFilename("v1.2.final.md")).toBe("v1.2.final");
    expect(titleFromFilename(".md")).toBe("Untitled");
    expect(validateUpload("a.pdf", 1)).toBe("unsupported_type");
    expect(validateUpload("a.md", MAX_UPLOAD_BYTES + 1)).toBe("too_large");
    expect(validateUpload("a.md", MAX_UPLOAD_BYTES)).toBeNull();
  });
});

describe("Feature: docshare-app, Property 11: Plain-text import preserves paragraphs", () => {
  const lineArb = fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim() !== "" && !/[\r\n]/.test(s));
  const blockArb = fc.array(lineArb, { minLength: 1, maxLength: 3 });

  it("yields one paragraph per non-empty block, in order", () => {
    fc.assert(
      fc.property(
        fc.array(blockArb, { minLength: 1, maxLength: 6 }),
        fc.constantFrom("\n\n", "\n\n\n", "\r\n\r\n", "\n \t\n"),
        (blocks, sep) => {
          const text = blocks.map((b) => b.join("\n")).join(sep);
          const doc = textToContent(text);
          expect(parseContent(doc)).toEqual(doc);
          expect(doc.content).toHaveLength(blocks.length);
          doc.content.forEach((node, i) => {
            expect(node.type).toBe("paragraph");
            const texts = (node as { content: { type: string; text?: string }[] }).content
              .filter((n) => n.type === "text")
              .map((n) => n.text);
            expect(texts).toEqual(blocks[i]);
          });
        },
      ),
      runs,
    );
  });

  it("passes the schema for arbitrary text", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (text) => {
        const doc = textToContent(text);
        expect(parseContent(doc)).toEqual(doc);
      }),
      runs,
    );
  });

  it("returns an empty paragraph for blank input", () => {
    expect(textToContent("  \n\n \n").content).toEqual([{ type: "paragraph" }]);
  });
});

const DANGEROUS = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  '<a href="javascript:alert(1)">x</a>',
  "[x](javascript:alert(1))",
  "[x](data:text/html;base64,PHNjcmlwdD4=)",
  "![x](data:image/png;base64,AAAA)",
  '<iframe src="https://evil"></iframe>',
  '<p style="color:red" onclick="x()">hi</p>',
  "<div><span>unclosed",
  "</p></ul></li><li><ol>",
  "<<script>script>",
  "<svg onload=alert(1)>",
  "<h1 onmouseover=x>t</h1>",
  "####### seven hashes",
  "###### six",
  "<style>*{}</style>",
  "<!-- c --><b>x</b>",
  "&lt;script&gt;",
];
const nestedList = (n: number) => Array.from({ length: n }, (_, i) => `${"  ".repeat(i)}- item ${i}`).join("\n");
const mdArb = fc.oneof(
  fc.string({ maxLength: 120 }),
  fc.array(fc.oneof(fc.string({ maxLength: 30 }), fc.constantFrom(...DANGEROUS), fc.constantFrom("# h\n", "- a\n", "1. b\n", "**b**", "*i*", "\n\n")), { maxLength: 12 }).map((p) => p.join("")),
  fc.integer({ min: 1, max: 60 }).map(nestedList),
  fc.integer({ min: 1, max: 12 }).map((n) => `${"#".repeat(n)} title`),
);

function tagsAndAttrs(html: string) {
  return [...html.matchAll(/<\/?([a-zA-Z][^\s/>]*)([^>]*)>/g)].map((m) => ({ name: m[1].toLowerCase(), rest: m[2].trim() }));
}

describe("Feature: docshare-app, Property 12: Markdown import is sanitized", () => {
  it("emits only allowlisted tags without attributes and valid content", () => {
    fc.assert(
      fc.property(mdArb, (md) => {
        for (const t of tagsAndAttrs(markdownToHtml(md))) {
          expect(ALLOWED.has(t.name)).toBe(true);
          expect(t.rest).toMatch(/^\/?$/);
        }
        const doc = markdownToContent(md);
        expect(parseContent(doc)).toEqual(doc);
      }),
      runs,
    );
  });

  it.each(DANGEROUS)("neutralises %s", (frag) => {
    const html = markdownToHtml(frag);
    expect(html).not.toMatch(/<(script|img|iframe|style|svg|a)\b|\son\w+=|javascript:|style=/i);
    parseContent(markdownToContent(frag));
  });

  it("handles very deep lists by staying within the depth cap", () => {
    parseContent(markdownToContent(nestedList(300)));
  });
});

describe("markdown conversion examples (Req 6.3)", () => {
  it("converts headings, lists, bold and italic", () => {
    const doc = markdownToContent("# Title\n\nSome **bold** and *it*\n\n- a\n- b\n\n1. one\n");
    expect(doc).toEqual({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Some " },
            { type: "text", text: "bold", marks: [{ type: "bold" }] },
            { type: "text", text: " and " },
            { type: "text", text: "it", marks: [{ type: "italic" }] },
          ],
        },
        {
          type: "bulletList",
          content: [
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "b" }] }] },
          ],
        },
        {
          type: "orderedList",
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] }],
        },
      ],
    });
  });

  it("maps deeper headings to level 3", () => {
    const doc = markdownToContent("###### deep");
    expect(doc.content[0]).toMatchObject({ type: "heading", attrs: { level: 3 } });
  });
});

describe("content size cap on conversion", () => {
  // Each "- a" line (4 bytes of markdown) expands to ~110 bytes of JSON.
  const big = "- a\n".repeat(Math.ceil(MAX_CONTENT_BYTES / 40));

  it("fits under the upload cap yet throws ContentTooLargeError when converted", () => {
    expect(big.length).toBeLessThan(MAX_UPLOAD_BYTES);
    expect(() => markdownToContent(big)).toThrow(ContentTooLargeError);
  });

  it("accepts a single-paragraph file of exactly the upload cap", () => {
    expect(() => textToContent("a".repeat(MAX_UPLOAD_BYTES))).not.toThrow();
  });
  it("applies to htmlToContent and textToContent", () => {
    expect(() => htmlToContent("<ul>" + "<li>a</li>".repeat(20000) + "</ul>")).toThrow(ContentTooLargeError);
    expect(() => textToContent("a\n\n".repeat(30000))).toThrow(ContentTooLargeError);
  });
});
