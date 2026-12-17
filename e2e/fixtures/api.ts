import { expect, type APIRequestContext } from '@playwright/test';
import type { AdminStatsDto, AuthResponseDto, ClubDto, EventDto } from '@contract';
import { ACCOUNTS, PASSWORD, uniqueSuffix, type Persona } from './auth';

/**
 * Test data made through the real API, so each mutating test owns what it changes and a retry starts
 * from fresh data. Pass the test's own `request` fixture, never `page.request`: signing in on the page's
 * context would replace the browser's refresh cookie and switch the user the page is signed in as.
 */

const DAY = 24 * 60 * 60 * 1000;

export async function tokenFor(request: APIRequestContext, persona: Persona): Promise<string> {
  const res = await request.post('/api/auth/login', { data: { email: ACCOUNTS[persona], password: PASSWORD } });
  expect(res.status()).toBe(200);
  const body: AuthResponseDto = await res.json();
  return body.accessToken;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/**
 * A published event, created by the seeded faculty member. It starts 60 days out, after every seeded
 * event, so the soonest-first events list still shows the seeded ones on its first page.
 */
export async function createEvent(request: APIRequestContext, over: Partial<EventDto> = {}): Promise<EventDto> {
  const token = await tokenFor(request, 'faculty');
  const start = new Date(Date.now() + 60 * DAY);
  const res = await request.post('/api/events', {
    headers: bearer(token),
    data: {
      title: `E2E Workshop ${uniqueSuffix()}`,
      description: 'Created by an end-to-end test.',
      category: 'workshop',
      status: 'published',
      location: 'Room 101',
      startDate: start.toISOString(),
      endDate: new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString(),
      maxCapacity: 10,
      ...over,
    },
  });
  expect(res.status()).toBe(201);
  const event: EventDto = await res.json();
  return event;
}

/** A club a brand-new student submits, so it waits in the admin approval queue. */
export async function createPendingClub(request: APIRequestContext): Promise<ClubDto> {
  const suffix = uniqueSuffix();
  const signup = await request.post('/api/auth/register', {
    data: { email: `e2e.founder.${suffix}@episup.edu`, password: PASSWORD, firstName: 'Fay', lastName: `Founder${suffix}` },
  });
  expect(signup.status()).toBe(201);
  const founder: AuthResponseDto = await signup.json();
  const res = await request.post('/api/clubs', {
    headers: bearer(founder.accessToken),
    data: { name: `E2E Club ${suffix}`, description: 'Submitted by an end-to-end test.', category: 'academic' },
  });
  expect(res.status()).toBe(201);
  const club: ClubDto = await res.json();
  expect(club.approvalStatus).toBe('pending');
  return club;
}

/** The admin dashboard figures, as the server computes them. */
export async function adminStats(request: APIRequestContext): Promise<AdminStatsDto> {
  const res = await request.get('/api/admin/stats', { headers: bearer(await tokenFor(request, 'admin')) });
  expect(res.status()).toBe(200);
  const stats: AdminStatsDto = await res.json();
  return stats;
}
