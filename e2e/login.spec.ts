import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORD, signInAs } from './fixtures/auth';

test.describe('Authentication', () => {
  test('signs in with a seeded account and its real password', async ({ page }) => {
    await signInAs(page, 'student');
    await expect(page.getByRole('heading', { name: /Welcome back, Priya/ })).toBeVisible();
  });

  test('rejects a wrong password, shows an error and stays on the login page', async ({ page }) => {
    await page.goto('/auth/login');
    await page.locator('input[type="email"]').fill(ACCOUNTS.student);
    await page.locator('input[type="password"]').fill('definitely-wrong');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('.mat-mdc-snack-bar-container')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('rejects an unknown email instead of signing in as someone else', async ({ page }) => {
    await page.goto('/auth/login');
    await page.locator('input[type="email"]').fill('nobody@episup.edu');
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('.mat-mdc-snack-bar-container')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('redirects an unauthenticated visit to the dashboard to the login page', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('signing out ends the session: /dashboard sends the visitor back to the login page', async ({ page }) => {
    await signInAs(page, 'student');
    await page.getByRole('button', { name: 'User account' }).click();
    await page.getByRole('menuitem', { name: /Sign Out/ }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login/);
    // The server revoked the refresh cookie too: a fresh load cannot restore the session from it.
    await page.reload();
    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(page.getByRole('heading', { name: /Welcome back, Priya/ })).toHaveCount(0);
  });

  test('keeps the session across a reload', async ({ page }) => {
    await signInAs(page, 'student');
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Priya/ })).toBeVisible();
  });

  test('shows the not-found page for an unknown route', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/this/does/not/exist');
    await expect(page).toHaveURL(/\/this\/does\/not\/exist/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
