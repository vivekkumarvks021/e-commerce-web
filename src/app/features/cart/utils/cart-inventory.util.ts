import { Product } from '@features/products/models/product.model';

// Calculate Remaining Purchasable Stock
export const getRemainingStock = (product: Product, cartQuantity = 0): number => {
  if (
    product.isActive === false ||
    !Number.isSafeInteger(product.stockQuantity) ||
    product.stockQuantity < 0 ||
    !Number.isSafeInteger(cartQuantity) ||
    cartQuantity < 0
  ) {
    return 0;
  }

  return Math.max(0, product.stockQuantity - cartQuantity);
};

// Validate Additional Quantity
export const canAddQuantity = (
  product: Product,
  cartQuantity: number,
  quantity: number,
): boolean => {
  return (
    Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    quantity <= getRemainingStock(product, cartQuantity)
  );
};
