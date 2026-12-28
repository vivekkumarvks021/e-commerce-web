import { Product } from '@features/products/models/product.model';

export interface WishlistItem {
  productId: string;

  product: Product | null;

  addedAt: string | null;

  isUnavailable: boolean;
}

export interface WishlistSnapshot {
  items: WishlistItem[];

  totalItems: number;
}

export interface WishlistResponse {
  success: boolean;

  message?: string;

  wishlist: WishlistSnapshot;
}

export interface WishlistMutationResponse {
  success: boolean;

  message: string;

  productId: string;

  isWishlisted: boolean;

  alreadySaved?: boolean;

  removed?: boolean;
}

export type WishlistOperationType = 'ADD' | 'REMOVE';

export interface WishlistPendingOperation {
  requestId: string;

  type: WishlistOperationType;
}

export interface WishlistState {
  items: WishlistItem[];

  loading: boolean;

  loaded: boolean;

  loadError: string | null;

  mutationError: string | null;

  pendingOperations: Record<string, WishlistPendingOperation>;

  sessionVersion: number;
}
