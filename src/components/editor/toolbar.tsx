"use client";
import type { ReactNode } from "react";
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";

type HeadingLevel = 1 | 2 | 3;

type ActiveState = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  heading1: boolean;
  heading2: boolean;
  heading3: boolean;
  bulletList: boolean;
  orderedList: boolean;
};

function IconSvg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const icons = {
  bold: (
    <IconSvg>
      <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
      <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
    </IconSvg>
  ),
  italic: (
    <IconSvg>
      <path d="M19 4h-9" />
      <path d="M14 20H5" />
      <path d="M15 4 9 20" />
    </IconSvg>
  ),
  underline: (
    <IconSvg>
      <path d="M6 4v6a6 6 0 0 0 12 0V4" />
      <path d="M4 21h16" />
    </IconSvg>
  ),
  heading1: (
    <IconSvg>
      <path d="M4 5v14M12 5v14M4 12h8" />
      <path d="m17 9 3-2v12" />
    </IconSvg>
  ),
  heading2: (
    <IconSvg>
      <path d="M4 5v14M12 5v14M4 12h8" />
      <path d="M16 10a2 2 0 1 1 4 0c0 1.5-4 4-4 7h4" />
    </IconSvg>
  ),
  heading3: (
    <IconSvg>
      <path d="M4 5v14M12 5v14M4 12h8" />
      <path d="M16 8h4l-2.5 3a2.5 2.5 0 1 1-1.5 4.5" />
    </IconSvg>
  ),
  bulletList: (
    <IconSvg>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </IconSvg>
  ),
  orderedList: (
    <IconSvg>
      <path d="M11 6h9M11 12h9M11 18h9" />
      <path d="M4 5.5 5.5 5v4M4 15h3l-3 4h3" />
    </IconSvg>
  ),
};

type ToolbarButtonProps = {
  label: string;
  title: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
};

function ToolbarButton({
  label,
  title,
  pressed,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`focus-ring inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control transition-colors duration-150 pointer-coarse:h-11 pointer-coarse:w-11 ${
        pressed
          ? "bg-accent text-white hover:bg-accent-hover active:bg-accent-active"
          : "text-slate-700 hover:bg-slate-100 active:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />;
}

export function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: instance }): ActiveState => ({
      bold: instance.isActive("bold"),
      italic: instance.isActive("italic"),
      underline: instance.isActive("underline"),
      heading1: instance.isActive("heading", { level: 1 }),
      heading2: instance.isActive("heading", { level: 2 }),
      heading3: instance.isActive("heading", { level: 3 }),
      bulletList: instance.isActive("bulletList"),
      orderedList: instance.isActive("orderedList"),
    }),
  });

  const toggleHeading = (level: HeadingLevel) =>
    editor.chain().focus().toggleHeading({ level }).run();

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      aria-orientation="horizontal"
      className="sticky top-[calc(4rem+1px)] z-10 mb-3 flex flex-wrap items-center gap-1 rounded-surface border border-slate-200 bg-white p-1 shadow-sm"
    >
      <ToolbarButton
        label="Bold"
        title="Bold (Ctrl+B)"
        pressed={active.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        {icons.bold}
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        title="Italic (Ctrl+I)"
        pressed={active.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        {icons.italic}
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        title="Underline (Ctrl+U)"
        pressed={active.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        {icons.underline}
      </ToolbarButton>
      <Divider />
      <ToolbarButton
        label="Heading 1"
        title="Heading 1"
        pressed={active.heading1}
        onClick={() => toggleHeading(1)}
      >
        {icons.heading1}
      </ToolbarButton>
      <ToolbarButton
        label="Heading 2"
        title="Heading 2"
        pressed={active.heading2}
        onClick={() => toggleHeading(2)}
      >
        {icons.heading2}
      </ToolbarButton>
      <ToolbarButton
        label="Heading 3"
        title="Heading 3"
        pressed={active.heading3}
        onClick={() => toggleHeading(3)}
      >
        {icons.heading3}
      </ToolbarButton>
      <Divider />
      <ToolbarButton
        label="Bulleted list"
        title="Bulleted list"
        pressed={active.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        {icons.bulletList}
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        title="Numbered list"
        pressed={active.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        {icons.orderedList}
      </ToolbarButton>
    </div>
  );
}
