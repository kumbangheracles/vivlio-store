import { CategoryParams, CategoryProps } from "@/types/category.types";
import { serverFetch } from "@/libs/serverFetch";

async function fetchCategory({
  status = true,
  isSuggested = false,
  limit = 10,
  sortDate = "newest_saved",
}: CategoryParams = {}): Promise<CategoryProps[]> {
  try {
    const params = new URLSearchParams({
      status: status.toString(),
      limit: limit.toString(),
    });

    if (isSuggested) {
      params.append("isSuggested", isSuggested.toString());
    }
    if (sortDate) {
      params.append("sortDate", sortDate);
    }

    const data = await serverFetch<{ results?: CategoryProps[] }>(
      `/book-category/public?${params}`,
      { revalidate: 60 },
    );
    return data?.results ?? [];
  } catch (err) {
    console.log("fetchCategory error:", err);
    return [];
  }
}

export default fetchCategory;
