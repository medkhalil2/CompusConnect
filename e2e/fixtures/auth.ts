import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'e2e-demo-password';

export const ACCOUNTS = {
  student: 'student@episup.edu',
  president: 'president@episup.edu',
  faculty: 'faculty@episup.edu',
  admin: 'admin@episup.edu',
} as const;

export type Persona = keyof typeof ACCOUNTS;

/** Signs in through the real login form against the seeded account and waits for the dashboard. */
export async function signInAs(page: Page, persona: Persona, password = PASSWORD): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('input[type="email"]').fill(ACCOUNTS[persona]);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/dashboard/);
}

let counter = 0;

/** A suffix no other test in this run, or retry of one, has used. */
export function uniqueSuffix(): string {
  counter += 1;
  return `${Date.now().toString(36)}${counter}`;
}

export interface FreshStudent {
  email: string;
  /** The display name officers see, unique so a test can pick this applicant out of a queue. */
  name: string;
}

/**
 * Creates a brand-new student through the real signup endpoint and signs in with the form.
 * Mutating specs use this so they never depend on, or disturb, the seeded personas' state.
 */
export async function signInAsFreshStudent(page: Page): Promise<FreshStudent> {
  const suffix = uniqueSuffix();
  const email = `e2e.${suffix}@episup.edu`;
  const lastName = `Tester${suffix}`;
  const res = await page.request.post('/api/auth/register', {
    data: { email, password: PASSWORD, firstName: 'Eve', lastName },
  });
  expect(res.status()).toBe(201);
  // Signup set the httpOnly refresh cookie on this context, so the app bootstraps a real session from it.
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: /Welcome back, Eve/ })).toBeVisible();
  return { email, name: `Eve ${lastName}` };
}
