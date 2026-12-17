import { test, expect, type Page } from '@playwright/test';
import { signInAs, signInAsFreshStudent } from './fixtures/auth';

async function openEvent(page: Page, title: string): Promise<void> {
  await page.goto('/events');
  await page.getByRole('link', { name: title }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

const IOT = 'Embedded Systems & IoT Prototyping Lab'; // capacity 2, one confirmed seed registration
const MOSAIC = 'Episup Global Mosaic & Performing Arts Showcase'; // capacity 2, full, one waitlisted

test.describe('Event registration', () => {
  test('registers for an event, shows the server ticket code and keeps it after a reload', async ({ page }) => {
    await signInAsFreshStudent(page);
    await openEvent(page, IOT);
    await page.getByTestId('rsvp-button').click();
    await expect(page.getByTestId('rsvp-result')).toContainText(/Ticket #/);
    await page.reload();
    await expect(page.getByTestId('rsvp-result')).toContainText(/Ticket #/);
    // Already registered: the button cannot be used to register a second time.
    await expect(page.getByTestId('rsvp-button')).toBeDisabled();
  });

  test('the event is now full, so the next person is put on the waitlist with a position', async ({ page }) => {
    // MOSAIC is full from the seed, so a new registrant must be waitlisted.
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
    await expect(page.getByText('Organizer Tools')).toHaveCount(0);
  });
});
