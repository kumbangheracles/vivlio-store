import { BookProps } from "@/types/books.type";
import { getServerSession } from "next-auth";
import { authOptions } from "@/libs/authOptions";
import { createServerAxios } from "@/libs/serverAxios";

async function fetchCartedBooks(): Promise<BookProps[]> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.accessToken) {
      return [];
    }

    const api = createServerAxios({ token: session.accessToken });
    const response = await api.get("/cart");
    return response.data.results ?? [];
  } catch (err) {
    console.log("fetchCartedBooks error:", err || err);
    return [];
  }
}

export default fetchCartedBooks;
