import { test, expect } from '@playwright/test';

test.describe('Checkout Flow & BD Validation', () => {
  test('should allow a user to add a product to cart and proceed to checkout', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Scroll down past the Hero + Featured Categories so client:visible WhatsNewSlider hydrates
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.45));

    const firstProductLink = page.locator('a[href^="/products/"]').first();
    await expect(firstProductLink).toBeVisible({ timeout: 10000 });

    const productUrl = await firstProductLink.getAttribute('href');
    await firstProductLink.click();

    await expect(page).toHaveURL(new RegExp(productUrl), { timeout: 12000 });

    const addToCartButton = page.locator('button:has-text("Add To Cart")');
    await expect(addToCartButton).toBeVisible({ timeout: 10000 });
    await expect(addToCartButton).toHaveAttribute('data-hydrated', 'true', { timeout: 10000 });
    await addToCartButton.click();

    const cartDrawer = page.locator('[aria-label="Shopping Bag"]');
    await expect(cartDrawer).toBeVisible({ timeout: 10000 });

    const checkoutButton = page.locator('a:has-text("Proceed to Secure Checkout")');
    await expect(checkoutButton).toBeVisible();
  });

  test('validates BD cascading shipping fees & phone format on /checkout', async ({ page }) => {
    // Seed cart directly in localStorage before navigating to /checkout
    await page.goto('/404');
    await page.evaluate(() => {
      localStorage.setItem(
        'nazrat-cart',
        JSON.stringify({
          'saree-midnight|Size: M': {
            id: 'saree-midnight|Size: M',
            productId: 'saree-midnight',
            title: 'Midnight Elegance Saree',
            price: 4500,
            imageUrl: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?q=80&w=400',
            quantity: 1,
            variant: 'Size: M',
          },
        })
      );
    });

    await page.goto('/checkout');
    await expect(page.locator('select[name="division"]')).toBeVisible();
    await expect(page.locator('text=Shipping (Dhaka Metro)')).toBeVisible();

    // Switch Area to Savar (Sub-area) -> ৳120
    await page.selectOption('select[name="area"]', 'Savar (Sub-area)');
    await expect(page.locator('text=Shipping (Dhaka Sub-area)')).toBeVisible();

    // Switch Division to Chattogram -> ৳150
    await page.selectOption('select[name="division"]', 'Chattogram');
    await expect(page.locator('text=Shipping (Outside Dhaka)')).toBeVisible();

    // Invalid BD phone should surface Zod error
    await page.fill('input[name="fullName"]', 'Test Buyer');
    await page.fill('input[name="phone"]', '12345');
    await page.fill('input[name="address"]', 'Road 1, House 2');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Enter a valid Bangladesh mobile number')).toBeVisible();
  });

  test('handles bKash return idempotently when reloaded', async ({ page }) => {
    await page.route('**/functions/v1/execute-bkash*', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
          },
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ success: true, alreadyCompleted: true, orderId: '00000000-0000-0000-0000-000000000001' }),
      });
    });

    await page.goto('/checkout/bkash/return?order=00000000-0000-0000-0000-000000000001&paymentID=TR0011TEST');
    await expect(page.locator('h1:has-text("Payment Confirmed")')).toBeVisible({ timeout: 8000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1:has-text("Payment Confirmed")')).toBeVisible({ timeout: 8000 });
  });
});
