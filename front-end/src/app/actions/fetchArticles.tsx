import { serverFetch } from "@/libs/serverFetch";
import { getServerSession } from "next-auth";
import {
  ArticleParams,
  ArticleProperties,
  ArticleStatusType,
} from "@/types/article.type";
import { authOptions } from "@/libs/authOptions";

async function fetchArticles({
  limit = 0,
  status = ArticleStatusType.PUBLISH,
  sortDate = "",
}: ArticleParams = {}): Promise<ArticleProperties[]> {
  try {
    const session = await getServerSession(authOptions);
    const accessToken = session?.accessToken;

    const params = new URLSearchParams({ status });
    if (sortDate) params.append("sortDate", sortDate.toString());
    if (limit) params.append("limit", limit.toString());

    const response = await serverFetch<{ results?: ArticleProperties[] }>(
      `/articles?${params}`,
      {
        revalidate: 60,
        token: accessToken,
      },
    );

    return (response.results ?? []).filter(
      (item) => item.status === "PUBLISHED",
    );
  } catch (err) {
    console.log("Error fetch articles:", err);
    return [];
  }
}

export default fetchArticles;
