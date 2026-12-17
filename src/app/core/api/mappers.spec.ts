import type { AnnouncementDto, ClubDto, EventDto, MembershipDto, NotificationDto, PaginatedDto, RegistrationDto, UserDto } from '@contract';
import {
  toAnnouncement, toClub, toClubMember, toEvent, toMembership, toNotification, toPaginated, toRegistration, toUser,
} from './mappers';

const ISO = '2026-12-17T10:30:00.000Z';
const ISO2 = '2027-01-02T08:00:00.000Z';

const eventDto = (over: Partial<EventDto> = {}): EventDto => ({
  id: 'e1', title: 'T', description: 'D', category: 'academic', status: 'published',
  startDate: ISO, endDate: ISO2, location: 'L', isOnline: false, currentRegistrations: 1,
  waitlistEnabled: true, tags: ['a', 'b'], organizerId: 'u1', organizerName: 'O',
  createdAt: ISO, updatedAt: ISO2, ...over,
});

describe('mappers', () => {
  it('parses every ISO date field into a Date instance', () => {
    const e = toEvent(eventDto());
    expect(e.startDate).toEqual(new Date(ISO));
    expect(e.endDate).toEqual(new Date(ISO2));
    expect(e.createdAt).toBeInstanceOf(Date);
    expect(e.updatedAt).toBeInstanceOf(Date);

    const user: UserDto = { id: 'u', email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'student', createdAt: ISO, updatedAt: ISO2 };
    expect(toUser(user).createdAt).toEqual(new Date(ISO));
    expect(toUser(user).updatedAt).toEqual(new Date(ISO2));

    const club = { id: 'c', name: 'n', description: 'd', category: 'x', tags: [], presidentId: 'p', presidentName: 'P',
      memberCount: 1, isPublic: true, requiresApproval: false, approvalStatus: 'approved', createdBy: 'p', createdAt: ISO, updatedAt: ISO2 } as ClubDto;
    expect(toClub(club).createdAt).toEqual(new Date(ISO));
    expect(toClub(club).updatedAt).toEqual(new Date(ISO2));

    const m: MembershipDto = { id: 'm', clubId: 'c', userId: 'u', role: 'member', status: 'active', joinedAt: ISO };
    expect(toMembership(m).joinedAt).toEqual(new Date(ISO));

    const r: RegistrationDto = { id: 'r', eventId: 'e', userId: 'u', status: 'confirmed', registeredAt: ISO, checkedInAt: ISO2 };
    expect(toRegistration(r).registeredAt).toEqual(new Date(ISO));
    expect(toRegistration(r).checkedInAt).toEqual(new Date(ISO2));

    const a: AnnouncementDto = { id: 'a', title: 't', content: 'c', type: 'global', priority: 'normal', authorId: 'u',
      authorName: 'n', authorRole: 'admin', isPinned: false, publishAt: ISO, expireAt: ISO2, createdAt: ISO, updatedAt: ISO2 };
    const am = toAnnouncement(a);
    expect([am.publishAt, am.expireAt, am.createdAt, am.updatedAt]).toEqual([new Date(ISO), new Date(ISO2), new Date(ISO), new Date(ISO2)]);

    const n: NotificationDto = { id: 'n', userId: 'u', type: 'system', title: 't', message: 'm', isRead: true, readAt: ISO2, createdAt: ISO };
    expect(toNotification(n).readAt).toEqual(new Date(ISO2));
    expect(toNotification(n).createdAt).toEqual(new Date(ISO));
  });

  it('leaves an optional absent date undefined rather than Invalid Date', () => {
    const r = toRegistration({ id: 'r', eventId: 'e', userId: 'u', status: 'confirmed', registeredAt: ISO });
    expect(r.checkedInAt).toBeUndefined();
    const n = toNotification({ id: 'n', userId: 'u', type: 'system', title: 't', message: 'm', isRead: false, createdAt: ISO });
    expect(n.readAt).toBeUndefined();
    const a = toAnnouncement({ id: 'a', title: 't', content: 'c', type: 'global', priority: 'normal', authorId: 'u',
      authorName: 'n', authorRole: 'admin', isPinned: false, publishAt: ISO, createdAt: ISO, updatedAt: ISO });
    expect(a.expireAt).toBeUndefined();
  });

  it('converts a null maxCapacity to undefined and carries viewer-specific fields', () => {
    expect(toEvent(eventDto({ maxCapacity: null })).maxCapacity).toBeUndefined();
    expect(toEvent(eventDto({ maxCapacity: 50 })).maxCapacity).toBe(50);
    const e = toEvent(eventDto({ ticketCode: 'TK', statusLabel: 'Waitlist', waitlistCount: 3 }));
    expect([e.ticketCode, e.statusLabel, e.waitlistCount]).toEqual(['TK', 'Waitlist', 3]);
    const c = toClub({ id: 'c', name: 'n', description: 'd', category: 'x', tags: [], presidentId: 'p', presidentName: 'P',
      memberCount: 1, isPublic: true, requiresApproval: false, approvalStatus: 'approved', createdBy: 'p', isJoined: true, myRole: 'officer',
      myMembershipStatus: 'active', createdAt: ISO, updatedAt: ISO });
    expect([c.isJoined, c.myRole, c.myMembershipStatus]).toEqual([true, 'officer', 'active']);

    const rejected = toClub({ id: 'c', name: 'n', description: 'd', category: 'x', tags: [], presidentId: 'p', presidentName: 'P',
      memberCount: 0, isPublic: true, requiresApproval: false, approvalStatus: 'rejected', rejectionReason: 'Too vague', createdBy: 'u',
      createdAt: ISO, updatedAt: ISO });
    expect([rejected.approvalStatus, rejected.rejectionReason, rejected.createdBy]).toEqual(['rejected', 'Too vague', 'u']);

    const row = toClubMember({ id: 'm', clubId: 'c', userId: 'u', role: 'member', status: 'pending', joinedAt: ISO, userName: 'Ada Lovelace' });
    expect([row.userName, row.joinedAt]).toEqual(['Ada Lovelace', new Date(ISO)]);
  });

  it('maps a paginated DTO preserving total, page, limit and totalPages', () => {
    const dto: PaginatedDto<EventDto> = { data: [eventDto()], total: 41, page: 3, limit: 10, totalPages: 5 };
    const p = toPaginated(dto, toEvent);
    expect(p).toEqual(expect.objectContaining({ total: 41, page: 3, limit: 10, totalPages: 5 }));
    expect(p.data[0].startDate).toBeInstanceOf(Date);
  });

  it('round-trips a tag array and a nested agenda entry unchanged', () => {
    const agenda = [{ time: '10:00', duration: '1h', title: 'Talk', location: 'Hall', description: 'x' }];
    const e = toEvent(eventDto({ tags: ['ai', 'ml'], agenda }));
    expect(e.tags).toEqual(['ai', 'ml']);
    expect(e.agenda).toEqual(agenda);
  });
});
