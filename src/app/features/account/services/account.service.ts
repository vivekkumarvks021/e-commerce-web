import { inject, Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { map, Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  UpdateProfileRequest,
  UpdateProfileResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
} from '../models/account.model';

@Injectable({
  providedIn: 'root',
})
export class AccountService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/users/me`;

  // Update Current User Profile
  updateProfile(payload: UpdateProfileRequest): Observable<UpdateProfileResponse> {
    return this.http.patch<UpdateProfileResponse>(this.apiUrl, payload).pipe(
      map((response) => {
        if (!response.success || !response.user) {
          throw new Error(response.message || 'Unable to update profile.');
        }

        return response;
      }),
    );
  }

  // Change Current User Password
  changePassword(payload: ChangePasswordRequest): Observable<ChangePasswordResponse> {
    return this.http.patch<ChangePasswordResponse>(`${this.apiUrl}/password`, payload).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to change password.');
        }

        return response;
      }),
    );
  }
}
