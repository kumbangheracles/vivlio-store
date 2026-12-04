import { getServerSession } from "next-auth";
import { authOptions } from "@/libs/authOptions";
import { createServerAxios } from "@/libs/serverAxios";

async function fetchUser() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || !session?.accessToken) {
    return null;
  }
  try {
    const api = createServerAxios({ token: session.accessToken });
    const res = await api.get(`/users/${session.user.id}`);
    return res.data.result;
  } catch (error) {
    console.log("Error fetch user: ", error);
    return null;
  }
}

export default fetchUser;
