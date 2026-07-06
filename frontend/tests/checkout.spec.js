import { test, expect } from '@playwright/test';

test.describe('Checkout Flow', () => {
  test('should allow a user to add a product to cart and proceed to checkout', async ({ page }) => {
    // 1. Go to homepage
    await page.goto('/');

    // 2. Wait for products to load and click on the first product link
    // Assuming products have links wrapping their images or titles
    const firstProductLink = page.locator('a[href^="/products/"]').first();
    await expect(firstProductLink).toBeVisible();
    
    const productUrl = await firstProductLink.getAttribute('href');
    await firstProductLink.click();

    // 3. Verify we are on the product page
    await expect(page).toHaveURL(new RegExp(productUrl));

    // 4. Find the Add to Cart button (might take a moment to hydrate)
    // The text on the button is "ADD TO CART"
    const addToCartButton = page.locator('button:has-text("ADD TO CART")');
    await expect(addToCartButton).toBeVisible();
    
    // Select a size if required (Assuming 'M' is available for the test)
    // Since some products are unstitched and don't have sizes, we'll softly try to select a size
    const sizeButton = page.locator('button', { hasText: /^M$/ });
    if (await sizeButton.isVisible()) {
      await sizeButton.click();
    }

    // Click Add to Cart
    await addToCartButton.click();

    // 5. Verify the cart drawer opens
    const cartDrawer = page.locator('.cart-drawer-container').first();
    // Wait for the drawer to slide in
    await expect(cartDrawer).toBeVisible({ timeout: 5000 });

    // 6. Verify checkout button exists in the cart
    const checkoutButton = page.locator('a:has-text("Proceed to Checkout")');
    await expect(checkoutButton).toBeVisible();
    
    // We stop here to avoid creating dummy orders in the database,
    // but the critical path (view -> add -> cart opens -> checkout button) is verified.
  });
});
