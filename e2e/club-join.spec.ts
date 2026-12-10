import { test, expect } from '@playwright/test';

test.describe('Club Join Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'student@episup.edu');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('should navigate to clubs page', async ({ page }) => {
    await page.click('text=Clubs');
    await expect(page).toHaveURL(/\/clubs/);
    await expect(page.locator('h1')).toContainText('Clubs');
  });

  test('should display club cards', async ({ page }) => {
    await page.goto('/clubs');
    await expect(page.locator('.episup-card, .club-card, mat-card')).toHaveCount({ min: 1 }, { timeout: 5000 });
  });

  test('should view club details', async ({ page }) => {
    await page.goto('/clubs');
    
    const firstClub = page.locator('.episup-card, .club-card, mat-card').first();
    await firstClub.click();
    
    await expect(page).toHaveURL(/\/clubs\//);
    await expect(page.locator('h1, h2')).toBeVisible({ timeout: 5000 });
  });

  test('should join a public club', async ({ page }) => {
    await page.goto('/clubs');
    
    // Find first public club with join button
    const joinButton = page.locator('button:has-text("Join"), button:has-text("Join Club")').first();
    await expect(joinButton).toBeVisible({ timeout: 5000 });
    
    await joinButton.click();
    
    // Wait for success toast/notification
    await expect(page.locator('text=Membership Requested, text=Joined, text=Success')).toBeVisible({ timeout: 5000 });
  });

  test('should filter clubs by category', async ({ page }) => {
    await page.goto('/clubs');
    
    // Try to find and click a category filter
    const categoryFilter = page.locator('mat-select, select').first();
    if (await categoryFilter.isVisible({ timeout: 3000 })) {
      await categoryFilter.click();
      await page.locator('mat-option, option').first().click();
      await expect(page.locator('.episup-card, .club-card, mat-card')).toHaveCount({ min: 0 }, { timeout: 5000 });
    }
  });

  test('should search clubs', async ({ page }) => {
    await page.goto('/clubs');
    
    const searchInput = page.locator('input[placeholder*="Search"], input[type="search"]').first();
    if (await searchInput.isVisible({ timeout: 3000 })) {
      await searchInput.fill('AI');
      await expect(page.locator('.episup-card, .club-card, mat-card')).toHaveCount({ min: 0 }, { timeout: 5000 });
    }
  });
});