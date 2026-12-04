import { GenreProperties } from "@/types/genre.type";
import { serverFetch } from "@/libs/serverFetch";

async function fetchGenres(): Promise<GenreProperties[]> {
  try {
    const data = await serverFetch<{ results?: GenreProperties[] }>(
      "/genres/public",
      { revalidate: 60 },
    );
    return (data.results ?? []).filter(
      (item) => item.status === "PUBLISHED",
    );
  } catch (err) {
    console.log("fetchGenres error:", err);
    return [];
  }
}

export default fetchGenres;
