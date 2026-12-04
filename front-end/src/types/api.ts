import { UserImage } from "./user.type";

export interface LoginResponse {
  status: number;
  message: string;
  results: {
    id: string; // sekarang required, nggak perlu `as string` lagi
    username: string;
    fullName: string | null;
    email: string | null;
    role: string;
    isVerified: boolean;
    profileImage?: {
      id?: string;
      userId?: string;
      imageUrl?: string;
      public_id?: string;
    };
    token: string;
    refreshToken: string;
  };
}
export interface ApiError {
  message: string;
  data: null;
}

export interface LoginCredentials {
  identifier: string;
  password: string;
}
