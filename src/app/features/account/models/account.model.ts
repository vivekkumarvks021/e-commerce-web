import type { CurrentUser } from '@features/auth/models/auth.model';

export type AccountProfile = CurrentUser;

export interface UpdateProfileRequest {
  name?: string;
  mobile?: string;
}

export interface UpdateProfileResponse {
  success: boolean;
  message: string;
  user: AccountProfile;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
}
