import { NextAuthOptions, User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import axios, { AxiosError } from "axios";
import type { LoginResponse, LoginCredentials } from "@/types/api";

const authAxios = axios.create({
  baseURL: process.env.API_BASE_URL || "http://localhost:3000",
  headers: { "Content-Type": "application/json" },
  timeout: 5000,
});

// ambil exp langsung dari JWT, jadi nggak hardcode 12 jam
const getTokenExpiry = (token: string): number => {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString(),
    );
    return payload.exp * 1000;
  } catch {
    return 0;
  }
};

async function refreshAccessToken(token: JWT): Promise<JWT> {
  try {
    // cookie browser nggak ikut dari server NextAuth, jadi kirim manual
    // (asumsi: /auth/refresh baca req.cookies.jwt dan balikin { token })
    const res = await authAxios.get("/auth/refresh", {
      headers: { Cookie: `jwt=${token.refreshToken}` },
    });
    const accessToken: string = res.data.token;

    return {
      ...token,
      accessToken,
      tokenExpiry: getTokenExpiry(accessToken),
      error: undefined,
    };
  } catch (error) {
    console.error("Refresh token failed:", (error as Error).message);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        identifier: { label: "Username or Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials): Promise<User | null> {
        if (!credentials?.identifier || !credentials?.password) return null;

        try {
          const loginData: LoginCredentials = {
            identifier: credentials.identifier,
            password: credentials.password,
          };
          const { data } = await authAxios.post<LoginResponse>(
            "/auth/login",
            loginData,
          );
          const r = data.results;
          if (!r) return null;

          return {
            id: r.id as string,
            username: r.username,
            fullName: r.fullName ?? null,
            email: r.email ?? null,
            role: r.role,
            isVerified: r.isVerified,
            profileImage: r.profileImage ?? null,
            token: r.token,
            refreshToken: r.refreshToken,
          };
        } catch (error) {
          // throw biar pesan backend sampai ke client (result.error)
          if (error instanceof AxiosError) {
            throw new Error(
              error.response?.data?.message ??
                "Tidak dapat terhubung ke server",
            );
          }
          throw error;
        }
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // login pertama
      if (user) {
        return {
          ...token,
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          role: user.role,
          isVerified: user.isVerified,
          profileImage: user.profileImage,
          accessToken: user.token,
          refreshToken: user.refreshToken,
          tokenExpiry: getTokenExpiry(user.token),
        };
      }

      // update() dari client, misal habis ganti foto/nama
      if (trigger === "update" && session) {
        if (session.fullName !== undefined) token.fullName = session.fullName;
        if (session.profileImage !== undefined)
          token.profileImage = session.profileImage;
      }

      // masih valid (buffer 1 menit)
      if (Date.now() < token.tokenExpiry - 60_000) return token;

      return refreshAccessToken(token);
    },

    async session({ session, token }) {
      session.user.id = token.id;
      session.user.username = token.username;
      session.user.fullName = token.fullName;
      session.user.role = token.role;
      session.user.isVerified = token.isVerified;
      session.user.profileImage = token.profileImage;
      session.accessToken = token.accessToken; // refreshToken sengaja TIDAK dikirim ke client
      session.error = token.error;
      return session;
    },
  },

  pages: { signIn: "/auth/login" },
  session: { strategy: "jwt", maxAge: 24 * 60 * 60 }, // samain dengan refresh token (1d)
  debug: process.env.NODE_ENV === "development",
};
