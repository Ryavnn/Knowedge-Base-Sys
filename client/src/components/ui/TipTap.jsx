import {
  useEditor,
  EditorContent,
  EditorContext,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from "@tiptap/react";
import { FloatingMenu, BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { useMemo, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Quote,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Minus,
  Undo,
  Redo,
  Type,
  ImageIcon,
  FileText,
} from "lucide-react";

const ResizableImageComponent = (props) => {
  const { node, updateAttributes, selected } = props;
  const [resizing, setResizing] = useState(false);
  const containerRef = useRef(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  const currentWidth = node.attrs.width || "100%";

  const handleMouseDown = (e, direction) => {
    e.preventDefault();
    e.stopPropagation();
    setResizing(true);
    startXRef.current = e.clientX;

    if (containerRef.current) {
      startWidthRef.current = containerRef.current.offsetWidth;
    }

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startXRef.current;
      const change = direction === "right" ? deltaX : -deltaX;
      const newWidthPx = startWidthRef.current + change;

      if (newWidthPx > 80 && containerRef.current?.parentElement) {
        const parentWidth = containerRef.current.parentElement.offsetWidth;
        const widthPercent = Math.min(
          100,
          Math.max(10, Math.round((newWidthPx / parentWidth) * 100))
        );
        updateAttributes({ width: `${widthPercent}%` });
      }
    };

    const handleMouseUp = () => {
      setResizing(false);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <NodeViewWrapper
      className="relative inline-block my-2 group max-w-full leading-none select-none"
      ref={containerRef}
      style={{ width: currentWidth }}
    >
      <div
        className={`relative inline-block max-w-full rounded-lg overflow-hidden transition-all ${
          selected || resizing ? "ring-2 ring-primary ring-offset-2" : ""
        }`}
      >
        <img
          src={node.attrs.src}
          alt={node.attrs.alt || ""}
          className="w-full h-auto rounded-lg object-contain block"
        />

        {/* Quick Size Presets Bar */}
        {(selected || resizing) && (
          <div className="absolute top-2 right-2 bg-background/90 backdrop-blur-md border border-border p-1 rounded-md shadow-md flex items-center gap-1 text-xs z-30">
            {["25%", "50%", "75%", "100%"].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateAttributes({ width: pct })}
                className={`px-1.5 py-0.5 rounded transition-colors ${
                  currentWidth === pct
                    ? "bg-primary text-primary-foreground font-medium"
                    : "hover:bg-accent text-foreground"
                }`}
              >
                {pct}
              </button>
            ))}
          </div>
        )}

        {/* Drag Resize Handles */}
        {(selected || resizing) && (
          <>
            <div
              onMouseDown={(e) => handleMouseDown(e, "right")}
              className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-8 bg-primary rounded-full cursor-ew-resize hover:scale-110 transition-transform shadow-md border border-background z-30"
              title="Drag to resize"
            />
            <div
              onMouseDown={(e) => handleMouseDown(e, "left")}
              className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-8 bg-primary rounded-full cursor-ew-resize hover:scale-110 transition-transform shadow-md border border-background z-30"
              title="Drag to resize"
            />
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
};

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: "100%",
        parseHTML: (element) =>
          element.getAttribute("width") || element.style.width || "100%",
        renderHTML: (attributes) => ({
          width: attributes.width,
          style: `width: ${attributes.width}; max-width: 100%; height: auto;`,
        }),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageComponent);
  },
});

const ToolbarButton = ({ onClick, isActive, disabled, children, title }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`p-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
      isActive
        ? "bg-primary text-primary-foreground shadow-xs"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
    } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
  >
    {children}
  </button>
);

const Tiptap = () => {
  const [title, setTitle] = useState("");
  const [articleType, setArticleType] = useState("sop");
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    extensions: [StarterKit, ResizableImage],
    editorProps: {
      attributes: {
        class:
          "prose dark:prose-invert max-w-none min-h-[400px] p-6 focus:outline-none bg-background rounded-b-xl text-foreground text-base leading-relaxed",
      },
    },
  });

  const providerValue = useMemo(() => ({ editor }), [editor]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !editor) return;

    setUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result;
      if (src) {
        editor.chain().focus().setImage({ src }).run();
      }
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    };
    reader.onerror = () => {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  if (!editor) return null;

  return (
    <EditorContext.Provider value={providerValue}>
      <div className="w-full border border-border rounded-xl shadow-sm bg-card overflow-hidden focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15 transition-all flex flex-col max-h-[700px]">
        {/* Article Title & Type Header Section */}
        <div className="p-4 border-b border-border bg-muted/20 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Type className="w-3.5 h-3.5" />
              <span>Article Title</span>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter a descriptive article title..."
              className="w-full text-2xl font-bold bg-transparent border-none outline-none placeholder:text-muted-foreground/50 text-foreground"
            />
          </div>

          <div className="shrink-0 sm:border-l sm:border-border sm:pl-4">
            <div className="flex items-center gap-2 mb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5" />
              <span>Article Type</span>
            </div>
            <select
              value={articleType}
              onChange={(e) => setArticleType(e.target.value)}
              className="bg-card border border-border text-foreground text-sm font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer shadow-xs"
            >
              <option value="sop">SOP (Standard Operating Procedure)</option>
              <option value="guide">Guide / Tutorial</option>
              <option value="faq">FAQ</option>
              <option value="product">Product Documentation</option>
            </select>
          </div>
        </div>

        {/* Editor Fixed Sticky Toolbar */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 p-2 border-b border-border bg-card/95 backdrop-blur-md shadow-xs shrink-0">
          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBold().run()}
              isActive={editor.isActive("bold")}
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleItalic().run()}
              isActive={editor.isActive("italic")}
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleStrike().run()}
              isActive={editor.isActive("strike")}
              title="Strikethrough"
            >
              <Strikethrough className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleCode().run()}
              isActive={editor.isActive("code")}
              title="Inline Code"
            >
              <Code className="w-4 h-4" />
            </ToolbarButton>
          </div>

          <div className="h-5 w-[1px] bg-border mx-1" />

          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
              isActive={editor.isActive("heading", { level: 1 })}
              title="Heading 1"
            >
              <Heading1 className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              isActive={editor.isActive("heading", { level: 2 })}
              title="Heading 2"
            >
              <Heading2 className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
              isActive={editor.isActive("heading", { level: 3 })}
              title="Heading 3"
            >
              <Heading3 className="w-4 h-4" />
            </ToolbarButton>
          </div>

          <div className="h-5 w-[1px] bg-border mx-1" />

          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              isActive={editor.isActive("bulletList")}
              title="Bullet List"
            >
              <List className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              isActive={editor.isActive("orderedList")}
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              isActive={editor.isActive("blockquote")}
              title="Blockquote"
            >
              <Quote className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              title="Horizontal Divider"
            >
              <Minus className="w-4 h-4" />
            </ToolbarButton>
          </div>

          <div className="h-5 w-[1px] bg-border mx-1" />

          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Insert Image"
            >
              <ImageIcon className="w-4 h-4" />
            </ToolbarButton>
          </div>

          <div className="flex items-center gap-0.5 ml-auto">
            <ToolbarButton
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              title="Undo"
            >
              <Undo className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              title="Redo"
            >
              <Redo className="w-4 h-4" />
            </ToolbarButton>
          </div>
        </div>

        {/* Bubble Menu for Quick Contextual Formatting */}
        <BubbleMenu editor={editor}>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-popover text-popover-foreground p-1 shadow-lg backdrop-blur-md">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`p-1.5 rounded text-xs font-semibold hover:bg-accent ${
                editor.isActive("bold")
                  ? "bg-accent text-accent-foreground font-bold"
                  : ""
              }`}
            >
              Bold
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`p-1.5 rounded text-xs italic hover:bg-accent ${
                editor.isActive("italic")
                  ? "bg-accent text-accent-foreground"
                  : ""
              }`}
            >
              Italic
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={`p-1.5 rounded text-xs line-through hover:bg-accent ${
                editor.isActive("strike")
                  ? "bg-accent text-accent-foreground"
                  : ""
              }`}
            >
              Strike
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={`p-1.5 rounded text-xs font-mono hover:bg-accent ${
                editor.isActive("code")
                  ? "bg-accent text-accent-foreground"
                  : ""
              }`}
            >
              Code
            </button>
          </div>
        </BubbleMenu>

        {/* Floating Menu */}
        <FloatingMenu editor={editor}>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-popover text-popover-foreground p-1 shadow-lg">
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
              className="px-2 py-1 text-xs rounded hover:bg-accent font-semibold"
            >
              H1
            </button>
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              className="px-2 py-1 text-xs rounded hover:bg-accent font-semibold"
            >
              H2
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className="px-2 py-1 text-xs rounded hover:bg-accent"
            >
              List
            </button>
          </div>
        </FloatingMenu>

        {/* Hidden file input for image insertion */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />

        {/* TipTap Editor Main Canvas (Scrollable area) */}
        <div className="flex-1 overflow-y-auto min-h-[350px]">
          <EditorContent editor={editor} />
        </div>
      </div>
    </EditorContext.Provider>
  );
};

export default Tiptap;
