import { test, expect, type Locator, type Page } from '@playwright/test';
import { signInAs, signInAsFreshStudent } from './fixtures/auth';

const AIML = 'Episup AI & Machine Learning Society'; // open
const DEBATE = 'Collegiate Debating Union'; // requires approval; president@episup.edu presides

function clubCard(page: Page, name: string): Locator {
  return page.locator('.club-card').filter({ has: page.getByRole('heading', { name }) });
}

async function openClub(page: Page, name: string): Promise<void> {
  await page.goto('/clubs');
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** Every joiner below is a brand-new student, so a retry never meets the previous attempt's membership. */
test.describe('Clubs', () => {
  test('joins an open club and is still a member after a reload', async ({ page }) => {
    await signInAsFreshStudent(page);
    await page.goto('/clubs');
    await clubCard(page, AIML).getByRole('button', { name: /Join/ }).click();
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
    await page.reload();
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
    await page.getByRole('button', { name: /My Clubs/ }).click();
    await expect(clubCard(page, AIML)).toBeVisible();
  });

  test('a request to an approval-gated club stays pending after a reload, and can be withdrawn', async ({ page }) => {
    await signInAsFreshStudent(page);
    await page.goto('/clubs');
    await clubCard(page, DEBATE).getByRole('button', { name: /Apply to Join/ }).click();
    await expect(clubCard(page, DEBATE).getByTestId('pending-approval')).toBeVisible();
    await expect(clubCard(page, DEBATE).getByText('Joined (Member)')).toHaveCount(0);

    // The pending state is the server's, not this session's.
    await page.reload();
    await expect(clubCard(page, DEBATE).getByTestId('pending-approval')).toBeVisible();

    await openClub(page, DEBATE);
    await page.getByTestId('withdraw-button').click();
    await expect(page.getByTestId('join-button')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('join-button')).toBeVisible();
  });

  test('a president approves the request and the member count rises', async ({ page }) => {
    const applicant = await signInAsFreshStudent(page);
    await page.goto('/clubs');
    await clubCard(page, DEBATE).getByRole('button', { name: /Apply to Join/ }).click();
    await expect(clubCard(page, DEBATE).getByTestId('pending-approval')).toBeVisible();
    await page.context().clearCookies();

    await signInAs(page, 'president');
    await openClub(page, DEBATE);
    const members = page.getByText(/^\d+ Active Members$/);
    await expect(members).toBeVisible();
    const before = Number((await members.textContent())!.match(/\d+/)![0]);

    const requests = page.getByTestId('pending-requests');
    await requests.getByRole('button', { name: `Approve ${applicant.name}`, exact: true }).click();
    await expect(requests.getByText(applicant.name)).toHaveCount(0);
    await expect(members).toHaveText(`${before + 1} Active Members`);

    await page.reload();
    await expect(page.getByText(`${before + 1} Active Members`)).toBeVisible();
    await expect(page.getByTestId('member-list')).toContainText(applicant.name);
  });

  test('the seeded student is already a member of the AI club', async ({ page }) => {
    await signInAs(page, 'student');
    await page.goto('/clubs');
    await expect(clubCard(page, AIML).getByText('Joined (Member)')).toBeVisible();
  });
});
