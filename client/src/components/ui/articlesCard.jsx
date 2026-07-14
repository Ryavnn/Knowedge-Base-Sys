const ArticlesCard = ({data}) => {
  return (
    <>
      {data.map((article) =>{
        const thumbnail = article.media_assets?.[0]

        return  (
        <div key={article.id} className="bg-red-200 h-60 w-80 rounded-md p-2">
          {thumbnail && (
            <img src={thumbnail.url} alt="Article thumbnail" className="w-full "/>
          )}
          
        </div>
        )
})}
    </>
  )
}

export default ArticlesCard