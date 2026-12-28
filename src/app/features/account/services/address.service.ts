import { inject, Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { map, Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  AddressBookResponse,
  AddressMutationResponse,
  CreateAddressRequest,
  UpdateAddressRequest,
} from '../models/address.model';

@Injectable({
  providedIn: 'root',
})
export class AddressService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/addresses`;

  // Get Saved Addresses
  getAddresses(): Observable<AddressBookResponse> {
    return this.http
      .get<AddressBookResponse>(this.apiUrl)
      .pipe(map((response) => this.validateResponse(response)));
  }

  // Add Address
  addAddress(payload: CreateAddressRequest): Observable<AddressMutationResponse> {
    return this.http
      .post<AddressMutationResponse>(this.apiUrl, payload)
      .pipe(map((response) => this.validateResponse(response)));
  }

  // Update Address
  updateAddress(
    addressId: string,
    payload: UpdateAddressRequest,
  ): Observable<AddressMutationResponse> {
    return this.http
      .put<AddressMutationResponse>(`${this.apiUrl}/${encodeURIComponent(addressId)}`, payload)
      .pipe(map((response) => this.validateResponse(response)));
  }

  // Delete Address
  deleteAddress(addressId: string): Observable<AddressMutationResponse> {
    return this.http
      .delete<AddressMutationResponse>(`${this.apiUrl}/${encodeURIComponent(addressId)}`)
      .pipe(map((response) => this.validateResponse(response)));
  }

  // Set Default Address
  setDefaultAddress(addressId: string): Observable<AddressMutationResponse> {
    return this.http
      .patch<AddressMutationResponse>(`${this.apiUrl}/${encodeURIComponent(addressId)}/default`, {})
      .pipe(map((response) => this.validateResponse(response)));
  }

  // Validate API Response
  private validateResponse<T extends AddressBookResponse>(response: T): T {
    if (!response.success) {
      throw new Error(response.message || 'Unable to process address request.');
    }

    return response;
  }
}
