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

  test('LiveSearch supports ARIA roles, Manglish synonyms, keyboard nav, analytics & zero-result fallback', async ({ page }) => {
    await page.addInitScript(() => {
      window.__capturedPosthog = [];
      window.posthog = {
        capture: (name, props) => window.__capturedPosthog.push({ name, props }),
      };
      window.dataLayer = [];
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const searchBtn = page.locator('button[aria-label="Search"]');
    await expect(searchBtn).toBeVisible();
    // Wait for HeaderActions client:idle island to hydrate before clicking
    await expect(searchBtn.locator('xpath=ancestor::astro-island[1]')).not.toHaveAttribute('ssr', '', { timeout: 10000 });
    await searchBtn.click();

    const dialog = page.locator('[role="dialog"][aria-modal="true"]');
    await expect(dialog).toBeVisible({ timeout: 10000 });

    const combobox = dialog.locator('input[role="combobox"]');
    await expect(combobox).toBeFocused({ timeout: 5000 });

    // Manglish synonym test ("koton" -> Cotton kurti)
    await combobox.fill('koton');
    const options = dialog.locator('[role="listbox"] [role="option"]');
    await expect(options.first()).toBeVisible({ timeout: 5000 });

    // Keyboard navigation test (ArrowDown selects first option)
    await combobox.press('ArrowDown');
    await expect(options.first()).toHaveAttribute('aria-selected', 'true');

    // Zero-results fallback -> Popular In-Stock Pieces + VIP Stylist Concierge button
    await combobox.fill('xyznonexistentpiece999');
    await expect(dialog.locator("text=We couldn't find an exact match")).toBeVisible({ timeout: 5000 });
    await expect(dialog.locator('text=Popular In-Stock Pieces')).toBeVisible();

    const vipBtn = dialog.locator('button:has-text("Ask VIP Stylist on WhatsApp")');
    await expect(vipBtn).toBeVisible();

    // Wait >800ms so analytics debounce fires
    await page.waitForTimeout(950);
    const trackedEvents = await page.evaluate(() => window.__capturedPosthog.map((e) => e.name));
    expect(trackedEvents).toContain('search_performed');
    expect(trackedEvents).toContain('search_zero_results');

    // Trigger VIP fallback -> opens LuxuryConcierge pre-filled with failed query
    await vipBtn.click();
    await expect(dialog).toBeHidden({ timeout: 5000 });
    await expect(page.locator('text=xyznonexistentpiece999')).toBeVisible({ timeout: 5000 });
  });
});
