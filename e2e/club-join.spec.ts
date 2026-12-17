import { test, expect, type Locator, type Page } from '@playwright/test';
import { signInAs, signInAsFreshStudent } from './fixtures/auth';

const AIML = 'Episup AI & Machine Learning Society'; // open
const DEBATE = 'Collegiate Debating Union'; // requires approval

function clubCard(page: Page, name: string): Locator {
  return page.locator('.club-card').filter({ has: page.getByRole('heading', { name }) });
}

test.describe('Clubs', () => {
  test('joins an open club and is still a member after a reload', async ({ page }) => {
    await signInAsFreshStudent(page);
    await page.goto('/clubs');
    await clubCard(page, AIML).getByRole('button', { name: /Join/ }).click();
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
    await page.reload();
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
  });

  test('requesting an approval-gated club shows it as pending, not joined', async ({ page }) => {
    await signInAsFreshStudent(page);
    await page.goto('/clubs');
    const card = clubCard(page, DEBATE);
    await card.getByRole('button', { name: /Join|Request/ }).click();
    await expect(card.getByTestId('pending-approval')).toBeVisible();
    await expect(card.getByText('Joined (Member)')).toHaveCount(0);
  });

  test('the seeded student is already a member of the AI club', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/clubs');
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
  });

});
