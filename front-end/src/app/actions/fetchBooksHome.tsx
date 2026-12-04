import { API_URL } from "@/libs/myAxios";
import { BookParams, BookProps, BookStatusType } from "@/types/books.type";
import { getServerSession } from "next-auth";
import { BaseResponBook } from "@/types/base.type";
import { authOptions } from "@/libs/authOptions";

async function fetchBooksHome({
  status = BookStatusType.PUBLISH,
  isRecomend = false,
  title = "",
  limit = 0,
  sortDate = "",
  sortPrice = 0,
  categoryId = "",
  categoryIds = "",
  genreId = "",
  genreIds = "",
  excludedId = "",
  isPopular = false,
  onlyAvailable = false,
}: BookParams = {}): Promise<BaseResponBook<BookProps>> {
  const session = await getServerSession(authOptions);
  const token = session?.accessToken;

  const params = new URLSearchParams({ status });
  const add = (key: string, value: unknown) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== false &&
      value !== 0
    ) {
      params.set(key, String(value).trim());
    }
  };

  add("isPopular", isPopular);
  add("isRecomend", isRecomend);
  add("onlyAvailable", onlyAvailable);
  add("excludeId", excludedId);
  add("title", title);
  add("limit", limit);
  add("sortDate", sortDate);
  add("sortPrice", sortPrice);
  add("categoryId", categoryId);
  add("categoryIds", categoryIds);
  add("genreId", genreId);
  add("genreIds", genreIds);

  const path = token ? "/books" : "/books/common-all";
  const res = await fetch(`${API_URL}${path}?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    // personalised -> no-store, publik -> boleh di-cache Next.js
    ...(token ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
  });

  if (!res.ok) {
    throw new Error(`fetchBooksHome failed: ${res.status} ${path}`);
  }
  return res.json();
}

export default fetchBooksHome;
