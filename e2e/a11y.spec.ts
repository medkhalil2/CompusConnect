import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signInAs } from './fixtures/auth';

const PUBLIC_PAGES = ['/auth/login', '/auth/register'];
const AUTHENTICATED_PAGES = [
  '/dashboard', '/events', '/clubs', '/announcements', '/calendar', '/notifications', '/profile', '/settings',
];

/**
 * Critical violations fail the test. Serious ones (colour contrast, label-content-name-mismatch,
 * nested-interactive) are real, are NOT yet fixed, and are recorded as annotations so they stay
 * visible in every report. They are tracked as open debt in docs/specs/2026-12-17-codebase-review.md.
 */
async function scan(page: Page, info: { annotations: { type: string; description?: string }[] }): Promise<string[]> {
  await page.waitForLoadState('networkidle');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  for (const v of results.violations.filter((x) => x.impact === 'serious')) {
    info.annotations.push({ type: 'a11y-serious', description: `${v.id}: ${v.nodes.length} node(s)` });
  }
  return results.violations
    .filter((v) => v.impact === 'critical')
    .map((v) => `${v.id} (critical): ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`);
}

test.describe('Accessibility', () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} has no critical violations`, async ({ page }, info) => {
      await page.goto(path);
      expect(await scan(page, info)).toEqual([]);
    });
  }

  test.describe('signed in', () => {
    test.beforeEach(async ({ page }) => {
      await signInAs(page, 'student');
    });
    for (const path of AUTHENTICATED_PAGES) {
      test(`${path} has no critical violations`, async ({ page }, info) => {
        await page.goto(path);
        // Guard against auditing the login page again after a silent redirect.
        await expect(page).toHaveURL(new RegExp(path.replace('/', '\\/')));
        expect(await scan(page, info)).toEqual([]);
      });
    }
  });

  test('/admin has no critical violations for an admin', async ({ page }, info) => {
    await signInAs(page, 'admin');
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin/);
    expect(await scan(page, info)).toEqual([]);
  });
});
