import fetchArticleDetail from "@/app/actions/fetchArticleDetail";
import ArticleDetail from "@/components/Articles/BlogDetail";

import { serverFetch } from "@/libs/serverFetch";
import { ArticleProperties } from "@/types/article.type";
import { Metadata } from "next";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "ViviBook - Article Detail",
  description: "Article Detail",
};

export async function generateStaticParams() {
  try {
    const res = await serverFetch<{
      results?: ArticleProperties[];
      result?: ArticleProperties[];
    }>("/articles?status=PUBLISHED&limit=10", { revalidate: 60 });

    const articles = res.results ?? res.result ?? [];
    if (!Array.isArray(articles)) return [];

    return articles
      .filter((article) => article?.id)
      .map((article) => ({ id: String(article.id) }));
  } catch (error) {
    console.error("Error fetching articles for static params:", error);
    return [];
  }
}

export const revalidate = 60;

const ArticleDetailPage = async ({ params }: PageProps) => {
  const { id } = await params;
  const dataArticle = await fetchArticleDetail(id);

  return (
    <div className="w-full min-h-screen">
      <ArticleDetail dataArticle={dataArticle} />
    </div>
  );
};

export default ArticleDetailPage;
