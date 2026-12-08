"use client";

import { Bold, Heading2, Italic, Link2, List, ListOrdered, RemoveFormatting, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const TOOLS: { icon: LucideIcon; label: string; command: string; arg?: string }[] = [
  { icon: Bold, label: "Bold", command: "bold" },
  { icon: Italic, label: "Italic", command: "italic" },
  { icon: Heading2, label: "Heading", command: "formatBlock", arg: "h2" },
  { icon: List, label: "Bulleted list", command: "insertUnorderedList" },
  { icon: ListOrdered, label: "Numbered list", command: "insertOrderedList" },
  { icon: Link2, label: "Link", command: "link" },
  { icon: RemoveFormatting, label: "Clear formatting", command: "removeFormat" },
];

/**
 * Small rich-text editor (bold, italic, heading, lists, links) on `contenteditable`.
 * It emits HTML; the server sanitises it to a tiny safe subset on save
 * (`sanitizeRichText`), so nothing typed or pasted here can inject script.
 *
 *   <RichTextEditor id="content" value={html} onChange={setHtml} label="Content (English)" />
 *
 * Pasted content is reduced to plain text so styling from Word/web pages does not leak in.
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  label,
  placeholder = "Write here…",
  invalid,
  minHeight = "10rem",
}: {
  id: string;
  value: string;
  onChange: (html: string) => void;
  label: string;
  placeholder?: string;
  invalid?: boolean;
  minHeight?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Push external changes (loading a record, "reset") into the editor without moving the caret
  // while the user is typing: only when the DOM differs from the incoming value.
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== value) el.innerHTML = value;
  }, [value]);

  function run(command: string, arg?: string) {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    if (ref.current) onChange(ref.current.innerHTML);
  }

  function addLink() {
    const url = window.prompt("Link address (https://…)", "https://");
    if (url && /^(https?:\/\/|mailto:|tel:)/i.test(url.trim())) run("createLink", url.trim());
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-background", invalid ? "border-crimson" : "border-line focus-within:border-ocean")}>
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap gap-1 border-b border-line bg-surface p-1.5">
        {TOOLS.map(({ icon: Icon, label: toolLabel, command, arg }) => (
          <button
            key={toolLabel}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => (command === "link" ? addLink() : run(command, arg))}
            aria-label={toolLabel}
            title={toolLabel}
            className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-line/70 hover:text-foreground"
          >
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
      </div>
      <div
        id={id}
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        aria-invalid={invalid}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        style={{ minHeight }}
        className="rich-text px-4 py-3 text-base outline-none empty:before:text-muted/70 empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
