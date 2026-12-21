"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { safeParseContent, type Content } from "@/lib/domain/content";
import { Toolbar } from "./toolbar";

export type EditorProps = {
  initialContent: Content;
  editable: boolean;
  onChange: (content: Content) => void;
};

const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    strike: false,
    code: false,
    codeBlock: false,
    blockquote: false,
    horizontalRule: false,
    link: false,
    trailingNode: false,
  }),
];

export function Editor({ initialContent, editable, onChange }: EditorProps) {
  const editor = useEditor({
    extensions,
    content: initialContent,
    editable,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "doc-editor",
        "aria-label": "Document content",
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor: instance }) => {
      const parsed = safeParseContent(instance.getJSON());
      if (parsed.success) onChange(parsed.data);
    },
  });

  return (
    <div>
      {editable && editor ? <Toolbar editor={editor} /> : null}
      <div className="doc-surface">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
