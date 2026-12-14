import { test, expect } from '@playwright/test';

// Verifies the server-side admin guard (middleware.ts) protects /admin/* routes.
// A visitor without an admin session must be redirected to the login page.
test.describe('Admin route guard', () => {
  test('redirects unauthenticated visitors away from /admin', async ({ page }) => {
    // Ensure no session cookie exists
    await page.context().clearCookies();

    const adminPaths = ['/admin', '/admin/products', '/admin/loyalty', '/admin/currency'];

    for (const path of adminPaths) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      // The middleware redirects to /account/login?redirect=<path>
      await expect(page).toHaveURL(/\/account\/login/);
    }
  });

  test('does not serve admin HTML to logged-out users', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    // Should never see the admin dashboard heading
    await expect(page.locator('text=Admin Dashboard')).toHaveCount(0);
  });
});
