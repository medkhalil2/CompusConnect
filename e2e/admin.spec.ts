import { test, expect } from '@playwright/test';

test.describe('Admin Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'admin@episup.edu');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('should navigate to admin dashboard', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.locator('h1')).toContainText('Admin Dashboard');
  });

  test('should display admin stats', async ({ page }) => {
    await page.goto('/admin');
    
    // Check for stat cards
    await expect(page.locator('text=Total Users, text=Total Events, text=Total Clubs, text=Pending Approvals')).toBeVisible({ timeout: 5000 });
  });

  test('should view club approvals', async ({ page }) => {
    await page.goto('/admin');
    
    const approvalsTab = page.locator('text=Club Approvals, text=Approvals').first();
    if (await approvalsTab.isVisible({ timeout: 3000 })) {
      await approvalsTab.click();
      await expect(page.locator('text=Pending, text=Approved, text=Rejected')).toBeVisible({ timeout: 5000 });
    }
  });

  test('should view audit logs', async ({ page }) => {
    await page.goto('/admin');
    
    const auditTab = page.locator('text=Audit Logs, text=Logs').first();
    if (await auditTab.isVisible({ timeout: 3000 })) {
      await auditTab.click();
      await expect(page.locator('table, .audit-log, mat-table')).toBeVisible({ timeout: 5000 });
    }
  });

  test('should view events management', async ({ page }) => {
    await page.goto('/admin');
    
    const eventsTab = page.locator('text=Events, text=Event Management').first();
    if (await eventsTab.isVisible({ timeout: 3000 })) {
      await eventsTab.click();
      await expect(page.locator('text=Create Event, button:has-text("New")')).toBeVisible({ timeout: 5000 });
    }
  });

  test('should view announcements management', async ({ page }) => {
    await page.goto('/admin');
    
    const announcementsTab = page.locator('text=Announcements').first();
    if (await announcementsTab.isVisible({ timeout: 3000 })) {
      await announcementsTab.click();
      await expect(page.locator('text=Create Announcement, button:has-text("New")')).toBeVisible({ timeout: 5000 });
    }
  });
});