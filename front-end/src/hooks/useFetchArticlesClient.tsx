"client";
import myAxios from "@/libs/myAxios";
import { ArticleProperties } from "@/types/article.type";
import { message } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const useFetchArticlesClient = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isError, setIsError] = useState<boolean>(false);
  const [dataArticle, setDataArticle] = useState<ArticleProperties | null>(
    null,
  );
  const fetchAllArticles = () => {};
  const fetchOneArticle = async (articleId: string) => {
    try {
      setIsLoading(true);
      const res = await myAxios.get(`/articles/${articleId}`);
      setDataArticle(res.data.result);
      console.log("res article client: ", res.data);
      setIsError(false);
    } catch (error) {
      console.error("Error fetch Article: ", error);
      message.error("Error fetch Article, please try again later.");
      setIsError(true);
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  return {
    isError,
    isLoading,
    fetchOneArticle,
    dataArticle,
    setDataArticle,
  };
};

export default useFetchArticlesClient;
