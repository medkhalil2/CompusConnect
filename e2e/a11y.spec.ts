import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility Audit', () => {
  const pages = [
    { path: '/auth/login', name: 'Login Page' },
    { path: '/auth/register', name: 'Register Page' },
    { path: '/dashboard', name: 'Dashboard' },
    { path: '/events', name: 'Events Page' },
    { path: '/clubs', name: 'Clubs Page' },
    { path: '/announcements', name: 'Announcements Page' },
    { path: '/calendar', name: 'Calendar Page' },
    { path: '/notifications', name: 'Notifications Page' },
    { path: '/profile', name: 'Profile Page' },
    { path: '/settings', name: 'Settings Page' },
    { path: '/admin', name: 'Admin Dashboard' },
  ];

  for (const pageInfo of pages) {
    test(`${pageInfo.name} should have no critical accessibility violations`, async ({ page }) => {
      await page.goto(pageInfo.path);
      await page.waitForLoadState('networkidle');

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();

      // Filter for critical and serious violations only
      const criticalViolations = accessibilityScanResults.violations.filter(
        v => v.impact === 'critical' || v.impact === 'serious'
      );

      if (criticalViolations.length > 0) {
        console.log(`${pageInfo.name} violations:`, criticalViolations);
      }

      expect(criticalViolations).toHaveLength(0);
    });
  }

  test('Dashboard should have no accessibility violations after login', async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'student@episup.edu');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      v => v.impact === 'critical' || v.impact === 'serious'
    );

    expect(criticalViolations).toHaveLength(0);
  });
});