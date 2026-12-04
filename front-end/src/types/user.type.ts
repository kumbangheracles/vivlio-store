type CategoryProps = {
  categoryId: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
};
export type UserProperties = {
  id?: string;
  name?: string;
  fullName?: string;
  username?: string;
  password?: string;
  email?: string;
  address?: string;
  roleId?: string;
  roleName?: string;
  confirmPassword?: string;
  verificationCode?: string;
  token?: string;
  isActive?: boolean;
  profileImage?: any;
  role?: string;
  oldPassword?: string;
  newPassword?: string;
  category_preference?: CategoryProps[];
};

export type UserImage = {
  userId: string;
  imageUrl: string;
  public_id: string;
};

export const ERole = {
  ADMIN: "admin",
  CUSTOMER: "customer",
  SUPER_ADMIN: "super_admin",
} as const;

export enum EUserRole {
  ADMIN = "admin",
  CUSTOMER = "customer",
  SUPER_ADMIN = "super_admin",
}

export type LoginProps = Pick<UserProperties, "password"> & {
  identifier?: string;
};

export const initialLogin: LoginProps = {
  identifier: "herkalsuper@admin.com",
  password: "superadmin123",
};

export const initialUser: UserProperties = {
  id: "",
  fullName: "",
  username: "",
  password: "",
  confirmPassword: "",
  roleId: "",
  isActive: false,
  roleName: "",
};
