import { ImageIcon } from "lucide-react"
import { Button } from "../../ui/button"

const ArticlesCard = ({data}) => {
  return (
    <>
      {data.map((article) =>{
        const thumbnail = article.media_assets?.[0]

        return (
          <div key={article.id} className="shadow-md h-85 w-80 rounded-md p-2 hover:scale-105 transition-all duration-300 cursor:pointer" >
            {thumbnail ? (
              <img
                src={thumbnail.url}
                alt="Article thumbnail"
                className="w-full h-[50%] rounded-md bg-gray-300"
              />
            ) : (
              <div className="w-full h-[50%] rounded-md bg-gray-300 flex items-center justify-center">
                <ImageIcon className="text-gray-400" size={48} />
              </div>
            )}
            <div className="h-[35%]">
              <span className="font-bold">{article.title}</span>
              <p className="text-xs">{article.summary}</p>
            </div>
            <div className="w-full h-auto mt-2 flex justify-between">
              <Button className="p-4" variant="secondary">
                Edit Article
              </Button>
              <Button className="p-4" variant="destructive">
                Delete
              </Button>
            </div>
          </div>
        );
})}
    </>
  )
}

export default ArticlesCard