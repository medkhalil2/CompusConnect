import { test, expect } from '@playwright/test';
import { signInAs } from './fixtures/auth';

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

  test('an admin sees real counts from the database', async ({ page }) => {
    await signInAs(page, 'admin');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Administration');
    const totalUsers = page.locator('.kpi-metric-card').filter({ hasText: 'Registered Campus Users' }).locator('.kpi-huge');
    await expect(totalUsers).toHaveText('4');
    await expect(page.locator('.kpi-huge').first()).not.toHaveText('—');
  });

  test('an admin approves a pending club and it appears in the public club list', async ({ page }) => {
    // Before approval a student cannot see the club at all.
    await signInAs(page, 'student');
    await page.goto('/clubs');
    await expect(page.getByRole('heading', { name: 'Episup AI & Machine Learning Society' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Vanguard Architecture Guild' })).toHaveCount(0);
    await page.context().clearCookies();

    await signInAs(page, 'admin');
    await page.goto('/admin');
    const row = page.locator('tr').filter({ hasText: 'Vanguard Architecture Guild' });
    await row.getByRole('button', { name: 'Approve club' }).click();
    await expect(row).toHaveCount(0);
    await page.goto('/clubs');
    await expect(page.getByRole('heading', { name: 'Vanguard Architecture Guild' })).toBeVisible();
  });
});
