export interface ProductPricing {
  mrpInPaise: number;
  priceInPaise: number;
  discountInPaise: number;
  discountPercentage: number;
  hasDiscount: boolean;
}

// Convert Product Price To Paise
export function parsePriceToPaise(value: string | null | undefined): number | null {
  if (typeof value !== 'string') {
    return null;
  }

  const amount = value.trim();

  if (amount.length > 20 || !/^\d+(\.\d{1,2})?$/.test(amount)) {
    return null;
  }

  const [rupees, paise = ''] = amount.split('.');

  const amountInPaise = BigInt(rupees) * 100n + BigInt(paise.padEnd(2, '0'));

  if (amountInPaise > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }

  return Number(amountInPaise);
}

// Calculate Product Pricing
export function getProductPricing(price: string, mrp?: string): ProductPricing | null {
  const priceInPaise = parsePriceToPaise(price);

  const mrpInPaise = parsePriceToPaise(mrp ?? price);

  if (priceInPaise === null || mrpInPaise === null || priceInPaise > mrpInPaise) {
    return null;
  }

  const discountInPaise = mrpInPaise - priceInPaise;

  const discountPercentage =
    mrpInPaise > 0 ? Number((BigInt(discountInPaise) * 100n) / BigInt(mrpInPaise)) : 0;

  return {
    mrpInPaise,

    priceInPaise,

    discountInPaise,

    discountPercentage,

    hasDiscount: discountInPaise > 0,
  };
}
