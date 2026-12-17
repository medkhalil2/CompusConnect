import { test, expect } from '@playwright/test';
import { signInAs } from './fixtures/auth';
import { adminStats, createPendingClub } from './fixtures/api';

test.describe('Admin', () => {
  test('a student is kept out of /admin', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);
  });

  test('a faculty member is kept out of /admin', async ({ page }) => {
    await signInAs(page, 'faculty');
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);
  });

  test('a student cannot open the event creation form', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/events/new');
    await expect(page).not.toHaveURL(/\/events\/new/);
  });

  test('an admin sees the user count the server reports', async ({ page, request }) => {
    // Other specs sign up users, so the figure is read from the server rather than assumed.
    const { totalUsers } = await adminStats(request);
    await signInAs(page, 'admin');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Administration');
    const tile = page.locator('.kpi-metric-card').filter({ hasText: 'Registered Campus Users' }).locator('.kpi-huge');
    await expect(tile).toHaveText(String(totalUsers));
  });

  test('an admin approves a pending club and it appears in the public club list', async ({ page, request }) => {
    // A club of this attempt's own, so a retry never finds it already approved.
    const club = await createPendingClub(request);

    // Before approval a student cannot see the club at all.
    await signInAs(page, 'student');
    await page.goto('/clubs');
    await expect(page.getByRole('heading', { name: 'Episup AI & Machine Learning Society' })).toBeVisible();
    await expect(page.getByRole('heading', { name: club.name })).toHaveCount(0);
    await page.context().clearCookies();

    await signInAs(page, 'admin');
    await page.goto('/admin');
    const row = page.locator('tr').filter({ hasText: club.name });
    await row.getByRole('button', { name: 'Approve club' }).click();
    await expect(row).toHaveCount(0);
    await page.goto('/clubs');
    await expect(page.getByRole('heading', { name: club.name })).toBeVisible();
  });
});
