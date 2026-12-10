import { test, expect } from '@playwright/test';

test.describe('Event Registration Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'student@episup.edu');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('should navigate to events page', async ({ page }) => {
    await page.click('text=Events');
    await expect(page).toHaveURL(/\/events/);
    await expect(page.locator('h1')).toContainText('Events');
  });

  test('should display event cards', async ({ page }) => {
    await page.goto('/events');
    await expect(page.locator('.episup-card, .event-card, mat-card')).toHaveCount({ min: 1 }, { timeout: 5000 });
  });

  test('should register for an event', async ({ page }) => {
    await page.goto('/events');
    
    // Find first available event with register button
    const registerButton = page.locator('button:has-text("Register"), button:has-text("Join")').first();
    await expect(registerButton).toBeVisible({ timeout: 5000 });
    
    await registerButton.click();
    
    // Wait for success toast/notification
    await expect(page.locator('text=Registration Confirmed, text=Registered, text=Success')).toBeVisible({ timeout: 5000 });
  });

  test('should view event details', async ({ page }) => {
    await page.goto('/events');
    
    const firstEvent = page.locator('.episup-card, .event-card, mat-card').first();
    await firstEvent.click();
    
    await expect(page).toHaveURL(/\/events\//);
    await expect(page.locator('h1, h2')).toBeVisible({ timeout: 5000 });
  });

  test('should cancel registration', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Find cancel button for a registered event
    const cancelButton = page.locator('button:has-text("Cancel"), button:has-text("Withdraw")').first();
    
    if (await cancelButton.isVisible({ timeout: 3000 })) {
      await cancelButton.click();
      await expect(page.locator('text=Registration Cancelled, text=Cancelled')).toBeVisible({ timeout: 5000 });
    }
  });
});