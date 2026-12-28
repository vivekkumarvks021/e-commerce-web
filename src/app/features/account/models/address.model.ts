export type AddressType = 'HOME' | 'WORK' | 'OTHER';

// Common Address Fields
export interface AddressPayload {
  addressType: AddressType;
  fullName: string;
  mobile: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pinCode: string;
  country: 'India';
}

// Saved Address
export interface SavedAddress extends AddressPayload {
  addressId: string;
  isDefault: boolean;
}

// Create Address Request
export interface CreateAddressRequest extends AddressPayload {
  isDefault?: boolean;
}

// Update Address Request
export type UpdateAddressRequest = AddressPayload;

// Address Book
export interface AddressBookResponse {
  success: boolean;
  message?: string;
  addresses: SavedAddress[];
  defaultAddressId: string | null;
}

// Address Mutation Response
export interface AddressMutationResponse extends AddressBookResponse {
  message: string;
  address?: SavedAddress;
}

// Address Dialog Data
export interface AddressDialogData {
  address?: SavedAddress;
  firstAddress?: boolean;
}

// Address Dialog Result
export type AddressDialogResult =
  | {
      status: 'saved';
      response: AddressMutationResponse;
    }
  | {
      status: 'refresh';
    };
