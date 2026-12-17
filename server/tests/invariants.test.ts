import { cancel as cancelRegistration } from '../src/modules/registrations/registrations.service';
import { signAccessToken } from '../src/lib/tokens';
import { Event, Notification, Registration, User } from '../src/models';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';
import '../src/db/plugins';

jest.setTimeout(60000);
withDb();

let n = 0;

async function makeUsers(count: number) {
  const users = await User.insertMany(
    Array.from({ length: count }, () => ({ email: `inv${(n += 1)}@episup.edu`, passwordHash: 'x', firstName: 'Inv', lastName: String(n), role: 'student' })),
  );
  return users.map((u) => ({ id: String(u._id), auth: `Bearer ${signAccessToken(u)}` }));
}

async function makeEvent(over: Record<string, unknown> = {}) {
  const [org] = await makeUsers(1);
  const e = await Event.create({
    title: 'Race',
    description: 'd',
    category: 'academic',
    status: 'published',
    startDate: new Date('2027-03-01T10:00:00.000Z'),
    endDate: new Date('2027-03-01T12:00:00.000Z'),
    location: 'Hall',
    organizerId: org!.id,
    organizerName: 'Org',
    maxCapacity: 5,
    waitlistEnabled: true,
    ...over,
  });
  return String(e._id);
}

// Each call builds its own agent: independent clients, genuinely in flight together.
const register = (ev: string, auth: string) => testApp().post(`/api/events/${ev}/register`).set('Authorization', auth);
const cancel = (ev: string, auth: string) => testApp().delete(`/api/events/${ev}/register`).set('Authorization', auth);

async function expectConsistent(ev: string) {
  const [event, confirmed, waitlisted] = await Promise.all([
    Event.findById(ev).lean(),
    Registration.countDocuments({ eventId: ev, status: 'confirmed' }),
    Registration.countDocuments({ eventId: ev, status: 'waitlisted' }),
  ]);
  expect(event!.currentRegistrations).toBe(confirmed);
  expect(event!.waitlistCount).toBe(waitlisted);
  if (event!.maxCapacity != null) expect(confirmed).toBeLessThanOrEqual(event!.maxCapacity);
  return { confirmed, waitlisted, event: event! };
}

describe('registration invariants', () => {
  it('has the unique {eventId, userId} index built before any race runs', async () => {
    const indexes = await Registration.collection.indexes();
    expect(indexes.some((i) => i.unique && JSON.stringify(i.key) === JSON.stringify({ eventId: 1, userId: 1 }))).toBe(true);
  });

  it('never exceeds maxCapacity when 20 users register concurrently for 5 seats', async () => {
    const ev = await makeEvent({ waitlistEnabled: false });
    const users = await makeUsers(20);
    const results = await Promise.all(users.map((u) => register(ev, u.auth)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409 && r.body.code === 'EVENT_FULL')).toHaveLength(15);
    const { confirmed } = await expectConsistent(ev);
    expect(confirmed).toBe(5);
  });

  it('confirms exactly one of two concurrent registrations for the last seat', async () => {
    const ev = await makeEvent({ maxCapacity: 1 });
    const [a, b] = await makeUsers(2);
    const [ra, rb] = await Promise.all([register(ev, a!.auth), register(ev, b!.auth)]);
    expect([ra.body.status, rb.body.status].sort()).toEqual(['confirmed', 'waitlisted']);
    const { confirmed, waitlisted } = await expectConsistent(ev);
    expect({ confirmed, waitlisted }).toEqual({ confirmed: 1, waitlisted: 1 });
  });

  it('gives concurrent waitlisters distinct positions', async () => {
    const ev = await makeEvent({ maxCapacity: 1 });
    const users = await makeUsers(9);
    await register(ev, users[0]!.auth);
    await Promise.all(users.slice(1).map((u) => register(ev, u.auth)));
    const rows = await Registration.find({ eventId: ev, status: 'waitlisted' }).lean();
    expect(rows.map((r) => r.waitlistPosition).sort((x, y) => x! - y!)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('answers a concurrent double submit by one user with one registration', async () => {
    const ev = await makeEvent();
    const [u] = await makeUsers(1);
    const results = await Promise.all(Array.from({ length: 6 }, () => register(ev, u!.auth)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.body.code === 'ALREADY_REGISTERED')).toHaveLength(5);
    const { confirmed } = await expectConsistent(ev);
    expect(confirmed).toBe(1);
  });

  it('promotes exactly one person when two cancellations race', async () => {
    const ev = await makeEvent({ maxCapacity: 2 });
    const [a, b, w1, w2, w3] = await makeUsers(5);
    await register(ev, a!.auth);
    await register(ev, b!.auth);
    await register(ev, w1!.auth);
    await register(ev, w2!.auth);
    await register(ev, w3!.auth);

    await Promise.all([cancel(ev, a!.auth), cancel(ev, b!.auth)]);
    // Two seats opened, so two promotions: the two lowest positions, each exactly once.
    const status = async (id: string) => (await Registration.findOne({ eventId: ev, userId: id }).lean())!.status;
    expect([await status(w1!.id), await status(w2!.id), await status(w3!.id)]).toEqual(['confirmed', 'confirmed', 'waitlisted']);
    expect(await Notification.countDocuments({ type: 'waitlist_promoted' })).toBe(2);
    const { confirmed, waitlisted } = await expectConsistent(ev);
    expect({ confirmed, waitlisted }).toEqual({ confirmed: 2, waitlisted: 1 });
  });

  it('promotes a lone waitlister once when two seats free at the same time', async () => {
    const ev = await makeEvent({ maxCapacity: 2 });
    const [a, b, w] = await makeUsers(3);
    await register(ev, a!.auth);
    await register(ev, b!.auth);
    await register(ev, w!.auth);
    await Promise.all([cancel(ev, a!.auth), cancel(ev, b!.auth)]);
    expect(await Notification.countDocuments({ type: 'waitlist_promoted' })).toBe(1);
    const { confirmed, waitlisted } = await expectConsistent(ev);
    expect({ confirmed, waitlisted }).toEqual({ confirmed: 1, waitlisted: 0 });
  });

  it('leaves currentRegistrations equal to the confirmed row count after a concurrent storm', async () => {
    const ev = await makeEvent({ maxCapacity: 5 });
    const users = await makeUsers(30);
    const first = users.slice(0, 20);
    await Promise.all(first.map((u) => register(ev, u.auth)));
    await expectConsistent(ev);

    // Cancellations, fresh registrations, and re-registrations by cancellers, all at once.
    const cancellers = first.filter((_, i) => i % 2 === 0);
    await Promise.all([
      ...cancellers.map((u) => cancel(ev, u.auth)),
      ...users.slice(20).map((u) => register(ev, u.auth)),
      ...cancellers.slice(0, 4).map((u) => register(ev, u.auth)),
    ]);
    const { confirmed, waitlisted, event } = await expectConsistent(ev);
    // No seat sits empty while someone waits.
    expect(confirmed < event.maxCapacity! ? waitlisted : 0).toBe(0);
  });

  it('releases the claimed seat when the registration insert fails', async () => {
    const ev = await makeEvent({ maxCapacity: 3 });
    const [a, b] = await makeUsers(2);
    await register(ev, a!.auth);
    const create = jest.spyOn(Registration, 'create').mockRejectedValueOnce(new Error('insert failed'));
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await register(ev, b!.auth);
    create.mockRestore();
    quiet.mockRestore();
    expect(res.status).toBe(500);
    expect((await expectConsistent(ev)).event.currentRegistrations).toBe(1);
    expect((await register(ev, b!.auth)).status).toBe(201);
  });

  it('keeps counters equal to rows when the promoted waitlister cancels mid-promotion', async () => {
    const ev = await makeEvent({ maxCapacity: 1 });
    const [a, w] = await makeUsers(2);
    await register(ev, a!.auth);
    await register(ev, w!.auth);

    // Right after the waitlister is popped to confirmed, they cancel: the old pop-first order let this
    // release a seat that had never been claimed.
    const real = Registration.findOneAndUpdate.bind(Registration);
    const spy = jest.spyOn(Registration, 'findOneAndUpdate').mockImplementation(((...args: Parameters<typeof real>) => {
      const filter = args[0] as { status?: unknown };
      const result = real(...args);
      if (filter.status !== 'waitlisted') return result;
      return result.then(async (popped: unknown) => {
        spy.mockRestore();
        await cancelRegistration(ev, w!.id);
        return popped;
      });
    }) as never);
    await cancel(ev, a!.auth);
    spy.mockRestore();

    const { confirmed, waitlisted } = await expectConsistent(ev);
    expect({ confirmed, waitlisted }).toEqual({ confirmed: 0, waitlisted: 0 });
    expect((await Registration.findOne({ eventId: ev, userId: w!.id }).lean())?.status).toBe('cancelled');
    // The seat is genuinely free again: the next registrant gets it and the one after waits.
    const [n1, n2] = await makeUsers(2);
    expect((await register(ev, n1!.auth)).body.status).toBe('confirmed');
    expect((await register(ev, n2!.auth)).body.status).toBe('waitlisted');
    await expectConsistent(ev);
  });
});
