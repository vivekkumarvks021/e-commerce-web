export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  mobile: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
}

export interface LoginResponse extends AuthResponse {
  token?: string;
}

export type UserType = 'user' | 'admin';

export interface CurrentUser {
  userId: string;
  name: string;
  email: string;
  mobile: string;
  userType: UserType;
}

export interface CurrentUserResponse extends AuthResponse {
  user?: CurrentUser;
}
