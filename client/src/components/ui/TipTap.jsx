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
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { useMemo, useRef, useState, useEffect } from "react";
import { uploadMedia } from "@/services/articleServices";
import { BASE_URL } from "@/config";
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
  Package,
  FolderTree,
  Table as TableIcon,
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

/**
 * Tiptap rich-text editor.
 *
 * Props:
 *   initialTitle       {string}   Pre-fill the title field (edit mode).
 *   initialContent     {string}   Pre-fill editor HTML content (edit mode).
 *   initialArticleType {string}   Pre-select article type dropdown.
 *   initialSummary     {string}   Pre-fill the summary field (edit mode).
 *   onSave             {function} Called with { title, summary, content, articleType } when Save Draft is clicked.
 *   onSubmit           {function} Called with { title, summary, content, articleType } when Submit is clicked.
 *   isSaving           {boolean}  Shows loading state on Save Draft button.
 *   isSubmitting       {boolean}  Shows loading state on Submit button.
 *   uploadError        {string}   Error message to display above the editor.
 */
const Tiptap = ({
  initialTitle = "",
  initialContent = "",
  initialArticleType = "sop",
  initialSummary = "",
  onSave,
  onSubmit,
  isSaving = false,
  isSubmitting = false,
  uploadError = null,
  initialProductId = "",
  initialCategoryId = "",
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [articleType, setArticleType] = useState(initialArticleType);
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState(initialProductId);
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(initialCategoryId);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/products`);
        const data = await res.json();
        setProducts(data);
        if (data.length > 0 && !initialProductId) {
          setProductId(data[0].id);
        }
      } catch (err) {
        console.error("Error fetching products:", err);
      }
    };
    fetchProducts();
  }, [initialProductId]);

  useEffect(() => {
    if (!productId) {
      setCategories([]);
      return;
    }
    const fetchCategories = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/categories?product_id=${productId}`);
        const data = await res.json();
        setCategories(data);
        if (data.length > 0 && !initialCategoryId) {
          setCategoryId(data[0].id);
        } else if (data.length === 0) {
          setCategoryId("");
        }
      } catch (err) {
        console.error("Error fetching categories:", err);
      }
    };
    fetchCategories();
  }, [productId, initialCategoryId]);

  const editor = useEditor({
    extensions: [
      StarterKit, 
      ResizableImage,
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: initialContent || "",
    editorProps: {
      attributes: {
        class:
          "prose dark:prose-invert max-w-none min-h-[400px] py-6 focus:outline-none text-foreground text-base leading-relaxed pb-40",
      },
    },
  });

  // Sync external initial values when they arrive (edit mode async load)
  useEffect(() => {
    if (initialTitle) setTitle(initialTitle);
  }, [initialTitle]);

  useEffect(() => {
    if (initialSummary) setSummary(initialSummary);
  }, [initialSummary]);

  useEffect(() => {
    if (initialArticleType) setArticleType(initialArticleType);
  }, [initialArticleType]);

  // Autosave logic
  useEffect(() => {
    if (!editor) return;
    
    // Check user preference
    let autoSaveEnabled = true; // default
    try {
      const prefs = localStorage.getItem("kb_editor_prefs");
      if (prefs) {
        const parsed = JSON.parse(prefs);
        if (parsed.autoSave === false) autoSaveEnabled = false;
      }
    } catch (e) {}

    if (!autoSaveEnabled) return;

    // We only autosave if there is a title and some content
    const interval = setInterval(() => {
      if (title.trim() && !editor.isEmpty && onSave && !isSaving && !isSubmitting) {
        onSave({
          title,
          summary,
          content: editor.getHTML(),
          articleType,
          productId,
          categoryId,
        });
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(interval);
  }, [title, summary, articleType, productId, categoryId, editor, onSave, isSaving, isSubmitting]);

  useEffect(() => {
    if (initialProductId) setProductId(initialProductId);
  }, [initialProductId]);

  useEffect(() => {
    if (initialCategoryId) setCategoryId(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    if (editor && initialContent && editor.isEmpty) {
      editor.commands.setContent(initialContent);
    }
  }, [editor, initialContent]);

  const providerValue = useMemo(() => ({ editor }), [editor]);

  const getPayload = () => ({
    title: title.trim(),
    summary: summary.trim(),
    content: editor ? editor.getHTML() : "",
    articleType,
    productId,
    categoryId,
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editor) return;

    setUploading(true);
    setImageError(null);
    try {
      const result = await uploadMedia(file, file.name);
      // Insert the server-hosted URL into the editor
      editor.chain().focus().setImage({ src: result.url, alt: result.alt_text || "" }).run();
    } catch (err) {
      setImageError(`Image upload failed: ${err.message}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  if (!editor) return null;

  return (
    <EditorContext.Provider value={providerValue}>
      <div className="w-full flex flex-col transition-all">

        {/* Error banners */}
        {(uploadError || imageError) && (
          <div className="px-4 py-2 bg-destructive/10 border-b border-destructive/30 text-destructive text-sm">
            {uploadError || imageError}
          </div>
        )}
        {/* Article Title, Type & Action Buttons Header */}
        <div className="py-6 shrink-0 flex flex-col gap-5">
          {/* Row 1: Title */}
          <div>
            <div className="flex items-center gap-2 mb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Type className="w-3.5 h-3.5" />
              <span>Article Title</span>
            </div>
              <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Article Title"
              className="w-full text-4xl md:text-5xl font-bold bg-transparent border-none outline-none placeholder:text-muted-foreground/30 text-foreground"
            />
          </div>

          {/* Row 2: Summary */}
          <div>
            <div className="flex items-center gap-2 mb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <span>Summary</span>
            </div>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short description shown on article cards…"
              rows={2}
              className="w-full text-base bg-transparent border-none outline-none placeholder:text-muted-foreground/40 text-foreground resize-none leading-relaxed"
            />
          </div>

          {/* Row 2: Type selector + action buttons */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-muted-foreground" />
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
                
                <div className="flex items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-muted-foreground" />
                  <select
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="bg-card border border-border text-foreground text-sm font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer shadow-xs"
                    required
                  >
                    <option value="" disabled>Select Product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <FolderTree className="w-3.5 h-3.5 text-muted-foreground" />
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="bg-card border border-border text-foreground text-sm font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer shadow-xs"
                    required
                  >
                    <option value="" disabled>Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
            </div>

            {/* Save / Submit buttons — live here so they can read title & content */}
            {(onSave || onSubmit) && (
              <div className="flex items-center gap-2 ml-auto">
                {onSave && (
                  <button
                    type="button"
                    onClick={() => onSave(getPayload())}
                    disabled={isSaving || isSubmitting}
                    className="h-9 px-3 text-sm font-medium rounded-lg border border-border bg-card hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? "Saving…" : "Save Draft"}
                  </button>
                )}
                {onSubmit && (
                  <button
                    type="button"
                    onClick={() => onSubmit(getPayload())}
                    disabled={isSubmitting || isSaving}
                    className="h-9 px-3 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? "Submitting…" : "Submit for Publishing"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Editor Fixed Sticky Toolbar */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 py-2 bg-background/95 backdrop-blur-md shrink-0 border-b border-border/40 mb-2">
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
            <ToolbarButton
              onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
              title="Insert Table"
            >
              <TableIcon className="w-4 h-4" />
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
