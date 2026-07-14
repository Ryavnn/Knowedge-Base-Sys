import Tiptap from "../ui/TipTap";
import EditorNav from "./editorNav";
const CreateArticle = () => {
  return (
    <div className="w-full flex flex-col gap-4 p-6 max-w-6xl mx-auto">
      <EditorNav />
      <Tiptap />
    </div>
  );
};

export default CreateArticle;