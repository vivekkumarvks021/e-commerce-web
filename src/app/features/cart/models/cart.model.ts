import { Product, StockConflict } from '@features/products/models/product.model';

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CartProductPayload {
  productId: string;
  quantity: number;
}

export interface CartSnapshot {
  cartId: string | null;
  items: CartItem[];
  unavailableProductIds: string[];
  stockConflicts: StockConflict[];
}

export interface CartResponse {
  success: boolean;
  message?: string;
  cart: CartSnapshot;
}

export interface CartState extends CartSnapshot {
  loading: boolean;
  loaded: boolean;

  pendingSaves: number;
  saveRevision: number;
  hasUnsavedChanges: boolean;

  loadError: string | null;
  saveError: string | null;

  sessionVersion: number;
}
