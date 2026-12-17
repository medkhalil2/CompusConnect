import mongoose from 'mongoose';
import { withDb } from './helpers/db';
import { User, Event, Registration, Club, Membership, RefreshToken } from '../src/models';

withDb();

const oid = () => new mongoose.Types.ObjectId();

function userDoc(email: string) {
  return { email, passwordHash: 'hash', firstName: 'A', lastName: 'B', role: 'student' as const };
}

describe('models', () => {
  it('serializes a document as { id } with no _id and no __v', async () => {
    const club = await Club.create({
      name: 'Serialization Club',
      description: 'd',
      category: 'academic',
      presidentId: oid(),
      presidentName: 'P',
      createdBy: oid(),
    });
    const json = club.toJSON() as unknown as Record<string, unknown>;
    expect(json['id']).toBe(String(club._id));
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('__v');
  });

  it('rejects a second registration for the same {eventId, userId} with code 11000', async () => {
    await Registration.init();
    const eventId = oid();
    const userId = oid();
    await Registration.create({ eventId, userId, status: 'confirmed', ticketCode: 'REG-1' });
    await expect(
      Registration.create({ eventId, userId, status: 'confirmed', ticketCode: 'REG-2' }),
    ).rejects.toMatchObject({ code: 11000 });
    expect(await Registration.countDocuments({ eventId, userId })).toBe(1);
  });

  it('rejects a second membership for the same {clubId, userId} with code 11000', async () => {
    await Membership.init();
    const clubId = oid();
    const userId = oid();
    await Membership.create({ clubId, userId, role: 'member', status: 'active' });
    await expect(
      Membership.create({ clubId, userId, role: 'officer', status: 'pending' }),
    ).rejects.toMatchObject({ code: 11000 });
    expect(await Membership.countDocuments({ clubId, userId })).toBe(1);
  });

  it('rejects a duplicate user email case-insensitively', async () => {
    await User.init();
    await User.create(userDoc('Case@Episup.edu'));
    await expect(User.create(userDoc('case@episup.EDU'))).rejects.toMatchObject({ code: 11000 });
    const stored = await User.findOne({ email: 'case@episup.edu' });
    expect(stored?.email).toBe('case@episup.edu');
  });

  it('never returns passwordHash from a plain find()', async () => {
    await User.create(userDoc('hidden@episup.edu'));
    const found = await User.findOne({ email: 'hidden@episup.edu' });
    expect(found?.passwordHash).toBeUndefined();
    const withHash = await User.findOne({ email: 'hidden@episup.edu' }).select('+passwordHash');
    expect(withHash?.passwordHash).toBe('hash');
    expect(JSON.stringify(withHash?.toJSON())).not.toContain('passwordHash');
  });

  it('does not accept club_admin as a stored role', async () => {
    await expect(User.create({ ...userDoc('ca@episup.edu'), role: 'club_admin' })).rejects.toThrow();
  });

  it('expires a refresh token document via its TTL index on expiresAt', async () => {
    await RefreshToken.init();
    const indexes = await RefreshToken.collection.indexes();
    const ttl = indexes.find((i) => i.key['expiresAt'] === 1);
    expect(ttl?.expireAfterSeconds).toBe(0);
    const tokenHash = indexes.find((i) => i.key['tokenHash'] === 1);
    expect(tokenHash?.unique).toBe(true);
  });

  it('stores unlimited capacity as null, never 0', async () => {
    const e = await Event.create({
      title: 't', description: 'd', category: 'other', startDate: new Date(), endDate: new Date(),
      location: 'x', organizerId: oid(), organizerName: 'o', maxCapacity: null,
    });
    expect(e.maxCapacity).toBeNull();
    await expect(
      Event.create({
        title: 't', description: 'd', category: 'other', startDate: new Date(), endDate: new Date(),
        location: 'x', organizerId: oid(), organizerName: 'o', maxCapacity: 0,
      }),
    ).rejects.toThrow();
  });
});

describe('sub-document serialization', () => {
  it('does not stamp a bogus id on _id-less sub-documents', async () => {
    const e = await Event.create({
      title: 't', description: 'd', category: 'other', startDate: new Date(), endDate: new Date(),
      location: 'x', organizerId: oid(), organizerName: 'o', slug: 'hidden-slug',
      agenda: [{ time: '9', duration: '1h', title: 'a', location: 'l' }],
      speakers: [{ name: 's', role: 'r', org: 'o', avatarUrl: 'u' }],
    });
    const json = e.toJSON() as unknown as Record<string, unknown>;
    expect(json).not.toHaveProperty('slug');
    expect(json['agenda']).toEqual([{ time: '9', duration: '1h', title: 'a', location: 'l' }]);
    expect(json['speakers']).toEqual([{ name: 's', role: 'r', org: 'o', avatarUrl: 'u' }]);
  });
});
