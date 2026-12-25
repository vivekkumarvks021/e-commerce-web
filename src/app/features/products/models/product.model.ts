export interface Product {
  productId: string;
  title: string;
  price: string;
  description: string;
  category: string;
  productImage: string;
}

export interface ProductListResponse {
  success: boolean;
  message?: string;
  products: Product[];
}

export interface ProductDetailsResponse {
  success: boolean;
  message?: string;
  product: Product[];
}

export interface ProductQueryParams {
  sort?: 'asc' | 'desc';
  limit?: number;
}
