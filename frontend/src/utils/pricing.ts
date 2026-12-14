/**
 * Safely parses a string or numeric price and returns an integer.
 * Removes currency symbols, commas, and handles invalid inputs.
 */
export const parsePrice = (price: string | number | null | undefined): number => {
  if (price === null || price === undefined) return 0;
  
  if (typeof price === 'number') {
    return isNaN(price) ? 0 : Math.floor(price);
  }
  
  const priceStr = price.toString().replace(/[^\d.-]/g, '');
  const parsed = parseInt(priceStr, 10);
  
  return isNaN(parsed) ? 0 : parsed;
};
