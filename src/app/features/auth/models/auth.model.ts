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
