import { test, expect } from '@playwright/test';

test.describe('Phase 0: Consent, Telemetry & Admin Data Quality Guard', () => {
  test('unauthenticated visitor is redirected from /admin/growth/data', async ({ page }) => {
    await page.goto('/admin/growth/data', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/account\/login/);
  });

  test('mobile 360px viewport: consent banner saves choice, privacy export returns JSON, and events beacon accepts valid payloads', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const consentBanner = page.locator('[aria-label="Privacy and cookie preferences"]');
    await expect(consentBanner).toBeVisible({ timeout: 10000 });
    await consentBanner.locator('button:has-text("Accept All")').click();
    await expect(consentBanner).toBeHidden();

    // Ensure no horizontal overflow on 360px mobile
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);

    // First-party event ingestion endpoint validates and accepts batch
    const evResp = await page.request.post('/api/engine/events', {
      data: {
        anonymousId: 'pw_mobile_test_anon',
        sessionId: 'pw_mobile_test_sess',
        events: [
          {
            eventName: 'product_viewed',
            productId: 'saree-midnight',
            trafficSource: 'facebook',
            deviceType: 'mobile',
          },
        ],
      },
    });
    expect(evResp.status()).toBe(202);
    const evJson = await evResp.json();
    expect(evJson.ok).toBe(true);
    expect(evJson.accepted).toBe(1);

    // Privacy export endpoint returns JSON cleanly
    const privResp = await page.request.get('/api/engine/privacy');
    expect(privResp.status()).toBe(200);
    const privJson = await privResp.json();
    expect(privJson).toHaveProperty('exported_at');
  });
});
