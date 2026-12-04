// types/next-auth.d.ts
import { DefaultSession } from "next-auth";
import { UserImage } from "./user.type";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      fullName?: string | null;
      role: string;
      isVerified: boolean;
      profileImage?: {
        id?: string;
        userId?: string;
        imageUrl?: string;
        public_id?: string;
      } | null;
    } & DefaultSession["user"];
    accessToken: string;
    error?: "RefreshAccessTokenError";
  }

  interface User {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
    isVerified: boolean;
    profileImage?: {
      id?: string;
      userId?: string;
      imageUrl?: string;
      public_id?: string;
    } | null;
    token: string;
    refreshToken: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
    isVerified: boolean;
    profileImage?: {
      id?: string;
      userId?: string;
      imageUrl?: string;
      public_id?: string;
    } | null;
    accessToken: string;
    refreshToken: string;
    tokenExpiry: number;
    error?: "RefreshAccessTokenError";
  }
}
