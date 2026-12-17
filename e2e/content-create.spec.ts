import { test, expect } from '@playwright/test';
import { signInAs, uniqueSuffix } from './fixtures/auth';

// Each test creates content under a name no other attempt used, so a retry starts clean.
test.describe('Creating content', () => {
  test("a club president creates a same-day evening event for their club, and it keeps its times", async ({ page }) => {
    const suffix = uniqueSuffix();
    const title = `Evening Debate Night ${suffix}`;
    await signInAs(page, 'president');
    await page.goto('/events/new');

    await page.getByLabel('Event Title').fill(title);
    await page.getByLabel('Full Description').fill('An open practice round for new members.');
    await page.getByRole('combobox', { name: /^Status/ }).click();
    await page.getByRole('option', { name: 'Published' }).click();
    // A student can only create events for a club they run, so the form asks which one.
    await page.getByRole('combobox', { name: /^Club/ }).click();
    await page.getByRole('option', { name: 'Collegiate Debating Union' }).click();
    await page.getByLabel('Start Date & Time').fill('2031-05-01T18:30');
    await page.getByLabel('End Date & Time').fill('2031-05-01T21:00');
    await page.getByLabel('Location').fill('Seminar Room 4');
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/events$/);

    await page.goto(`/events?q=${suffix}`);
    await page.getByRole('link', { name: title }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.locator('.summary-bar')).toContainText('May 1, 2031 • 6:30 PM - 9:00 PM');
    await expect(page.locator('.host-club-name')).toHaveText('Collegiate Debating Union');
  });

  test('a faculty member publishes a campus-wide announcement', async ({ page }) => {
    const title = `Library hours ${uniqueSuffix()}`;
    await signInAs(page, 'faculty');
    await page.goto('/announcements/new');
    // Faculty start on the campus-wide type; nothing about a club is asked.
    await expect(page.getByRole('combobox', { name: /^Type/ })).toContainText('Global');

    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Content').fill('The library stays open until midnight during finals week.');
    await page.getByRole('button', { name: /Publish Announcement/ }).click();

    await expect(page).toHaveURL(/\/announcements$/);
    await expect(page.getByText(title).first()).toBeVisible();
  });
});
