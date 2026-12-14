import { test, expect } from '@playwright/test';

test.describe('Storefront Mascot, Performance & ERP Guardrails', () => {
  test('unauthenticated visitors are redirected from all /admin/erp/* routes', async ({ page }) => {
    await page.context().clearCookies();

    const erpRoutes = [
      '/admin/erp/integrations',
      '/admin/erp/pos',
      '/admin/erp/inventory',
      '/admin/erp/fulfillment',
      '/admin/erp/procurement',
      '/admin/erp/finance',
      '/admin/erp/marketing-sync',
      '/admin/erp/team',
    ];

    for (const route of erpRoutes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/account\/login/);
    }
  });

  test('public storefront renders dragonfly.webp with naturalWidth > 0 and zero console errors', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const mascotImgs = page.locator('img[src="/logo/mascot/dragonfly.webp"]');
    const count = await mascotImgs.count();
    expect(count).toBeGreaterThanOrEqual(2);

    // Scroll first divider into view without Playwright animation-stability hang on .mascot-float
    await mascotImgs.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await expect
      .poll(
        () => mascotImgs.first().evaluate((el) => el.complete && el.naturalWidth > 0),
        { timeout: 8000 }
      )
      .toBe(true);

    // Filter out expected third-party ad/analytics blocked noise if offline
    const appErrors = consoleErrors.filter(
      (e) => !e.includes('googletagmanager') && !e.includes('klaviyo') && !e.includes('posthog')
    );
    expect(appErrors).toEqual([]);

    // Verify OG preview meta tag & no horizontal overflow on desktop and mobile
    const ogImg = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImg).toContain('og-preview.png');

    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(vp);
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflows).toBe(false);
    }
  });

  test('ERP API endpoints reject unauthenticated requests cleanly', async ({ request }) => {
    const ordersRes = await request.get('/api/v1/orders');
    expect(ordersRes.status()).toBe(401);

    const invRes = await request.patch('/api/v1/inventory', {
      data: { products: [] },
    });
    expect(invRes.status()).toBe(401);

    const receiptRes = await request.post('/api/send-receipt', {
      headers: { 'x-internal-secret': 'wrong' },
      data: {},
    });
    // Either 401 (unauthorized) or 403 (CSRF) blocks unauthenticated access
    expect([401, 403]).toContain(receiptRes.status());

    // DM POS & courier booking endpoints must also reject unauthenticated callers
    const posRes = await request.post('/admin/api/pos-order', {
      data: { items: [{ product_id: 'saree-midnight', quantity: 1 }] },
    });
    expect([401, 403]).toContain(posRes.status());

    const courierRes = await request.post('/api/v1/couriers/book', {
      data: { orderId: '00000000-0000-0000-0000-000000000001', provider: 'steadfast' },
    });
    expect([401, 403]).toContain(courierRes.status());
  });
});
