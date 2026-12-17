import { test, expect, type Page } from '@playwright/test';
import { signInAs, signInAsFreshStudent } from './fixtures/auth';
import { createEvent } from './fixtures/api';

async function openEvent(page: Page, title: string): Promise<void> {
  await page.goto('/events');
  await page.getByRole('link', { name: title }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

const IOT = 'Embedded Systems & IoT Prototyping Lab'; // capacity 2, one confirmed seed registration
const MOSAIC = 'Episup Global Mosaic & Performing Arts Showcase'; // capacity 2, full, one waitlisted

// Every test that registers someone does so as a brand-new student, and the ones that need a seat use an
// event made for that test, so a retry never meets the seats or rows the previous attempt took.
test.describe('Event registration', () => {
  test('registers for an event, shows the server ticket code and keeps it after a reload', async ({ page, request }) => {
    const event = await createEvent(request);
    await signInAsFreshStudent(page);
    await page.goto(`/events/${event.id}`);
    await page.getByTestId('rsvp-button').click();
    await expect(page.getByTestId('rsvp-result')).toContainText(/Ticket #/);
    await page.reload();
    await expect(page.getByTestId('rsvp-result')).toContainText(/Ticket #/);
    // Already registered: the button cannot be used to register a second time.
    await expect(page.getByTestId('rsvp-button')).toBeDisabled();
  });

  test('the registration count changes after a reload and returns after cancelling', async ({ page, request }) => {
    const event = await createEvent(request, { maxCapacity: 10 });
    await signInAsFreshStudent(page);
    await page.goto(`/events/${event.id}`);
    const filled = page.locator('.summary-bar .sum-val-mono');
    await expect(filled).toHaveText('0 / 10 Filled');

    await page.getByTestId('rsvp-button').click();
    await expect(page.getByTestId('rsvp-result')).toContainText(/Ticket #/);
    await page.reload();
    await expect(filled).toHaveText('1 / 10 Filled');

    await page.goto('/dashboard');
    const row = page.locator('.registered-event-item').filter({ hasText: event.title });
    await row.getByRole('button', { name: 'Cancel' }).click();
    await expect(row).toHaveCount(0);

    await page.goto(`/events/${event.id}`);
    await expect(filled).toHaveText('0 / 10 Filled');
    await expect(page.getByTestId('rsvp-button')).toBeEnabled();
  });

  test('a full event puts the next person on the waitlist with a position', async ({ page }) => {
    // MOSAIC is full from the seed, so every new registrant, on any attempt, is waitlisted.
    await signInAsFreshStudent(page);
    await openEvent(page, MOSAIC);
    await page.getByTestId('rsvp-button').click();
    const result = page.getByTestId('rsvp-result');
    await expect(result).toContainText('You are on the waitlist');
    await expect(result).toContainText(/Position #\d+/);
  });

  test('shows a seeded registration for the seeded student', async ({ page }) => {
    await signInAs(page, 'student');
    await openEvent(page, IOT);
    await expect(page.getByTestId('rsvp-result')).toContainText('Ticket #REG-9230');
  });

  test('shows a not-found view for an event id that does not exist', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/events/000000000000000000000000');
    await expect(page.getByRole('heading', { level: 1, name: 'Event not found' })).toBeVisible();
  });

  test('does not show organizer tools to a student', async ({ page }) => {
    await signInAs(page, 'student');
    await openEvent(page, IOT);
    await expect(page.getByTestId('rsvp-result')).toBeVisible();
    await expect(page.getByTestId('organizer-tools')).toHaveCount(0);
  });

  test('shows organizer tools to the event organizer', async ({ page, request }) => {
    const event = await createEvent(request);
    await signInAs(page, 'faculty');
    await page.goto(`/events/${event.id}`);
    await expect(page.getByTestId('organizer-tools')).toBeVisible();
  });
});
