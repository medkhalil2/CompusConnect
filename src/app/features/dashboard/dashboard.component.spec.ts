import { signal, WritableSignal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { ClubService } from '../../core/services/club.service';
import { NotificationService } from '../../core/services/notification.service';
import { AnnouncementService } from '../../core/services/announcement.service';
import { ToastService } from '../../core/services/toast.service';
import { Announcement, Club, ClubMembership, Event, EventRegistration } from '../../core/models';

const DAY = 86_400_000;

function makeEvent(id: string, startsInDays: number, over: Partial<Event> = {}): Event {
  const start = new Date(Date.now() + startsInDays * DAY);
  return {
    id,
    title: `Event ${id}`,
    description: 'd',
    category: 'academic',
    status: 'published',
    startDate: start,
    endDate: new Date(start.getTime() + 3600_000),
    location: 'Hall 1',
    isOnline: false,
    currentRegistrations: 4,
    waitlistEnabled: false,
    tags: [],
    organizerId: 'o',
    organizerName: 'Org',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

function makeClub(id: string, over: Partial<Club> = {}): Club {
  return {
    id,
    name: `Club ${id}`,
    description: 'd',
    category: 'tech',
    tags: [],
    presidentId: 'p',
    presidentName: 'Pres',
    memberCount: 12,
    isPublic: true,
    requiresApproval: false,
    approvalStatus: 'approved',
    createdBy: 'p',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

const membership = (clubId: string, status: ClubMembership['status']): ClubMembership => ({
  id: 'm',
  clubId,
  userId: 'u1',
  role: 'member',
  status,
  joinedAt: new Date(),
});

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let el: HTMLElement;
  let registrations: WritableSignal<Event[]>;
  let myClubs: WritableSignal<Club[]>;
  let allClubs: WritableSignal<Club[]>;
  let eventService: Record<string, unknown> & { cancelRegistration: jest.Mock };
  let clubService: Record<string, unknown> & { joinClub: jest.Mock };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock };

  beforeEach(async () => {
    registrations = signal([makeEvent('e1', 3, { title: 'Robotics Night', ticketCode: 'TKT-77' })]);
    myClubs = signal([makeClub('mine', { name: 'Chess Club', memberCount: 31 })]);
    allClubs = signal([makeClub('mine'), makeClub('open', { name: 'Quant Society' })]);
    eventService = {
      myRegistrations: registrations,
      upcomingEvents: signal([makeEvent('f1', 5, { title: 'Quantum Talk', maxCapacity: 200, currentRegistrations: 150 })]),
      getEvents: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 12, totalPages: 1 }),
      loadMyRegistrations: jest.fn().mockResolvedValue([]),
      getUserRegistration: jest.fn((id: string): EventRegistration => ({
        id: 'r',
        eventId: id,
        userId: 'u1',
        status: 'confirmed',
        ticketCode: 'TKT-77',
        registeredAt: new Date(),
      })),
      cancelRegistration: jest.fn().mockResolvedValue(undefined),
    };
    clubService = {
      myMemberships: myClubs,
      clubs: allClubs,
      getClubs: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 12, totalPages: 1 }),
      getMyClubs: jest.fn().mockResolvedValue([]),
      joinClub: jest.fn().mockResolvedValue(membership('open', 'active')),
    };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal({ firstName: 'Ada' }), clubRoles: signal({ mine: 'president' }) } },
        { provide: EventService, useValue: eventService },
        { provide: ClubService, useValue: clubService },
        { provide: NotificationService, useValue: { unreadCount: signal(5), refreshUnreadCount: jest.fn().mockResolvedValue(5) } },
        {
          provide: AnnouncementService,
          useValue: {
            pinnedAnnouncements: signal([
              { id: 'a1', title: 'Water shutoff', type: 'emergency', authorName: 'Facilities', publishAt: new Date(), content: 'x', priority: 'high' } as Announcement,
            ]),
            getAnnouncements: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 5, totalPages: 1 }),
          },
        },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('renders the signed-in user data rather than literals', () => {
    const text = el.textContent ?? '';
    expect(text).toContain('Ada, you have 1 event scheduled this week');
    expect(text).toContain('Robotics Night');
    expect(text).toContain('TKT-77');
    expect(text).toContain('Chess Club');
    expect(text).toContain('31 members');
    expect(text).toContain('Quant Society');
    expect(text).toContain('Water shutoff');
    expect(text).toContain('Quantum Talk');
    expect(text).toContain('150/200');
    for (const invented of ['REG-8921', 'Priya', 'BioTech', 'Episup Central Sync', 'Week 6 of 16']) {
      expect(text).not.toContain(invented);
    }
  });

  it('the Cancel button on a registered poster withdraws that registration', () => {
    const cancel = el.querySelector<HTMLButtonElement>('.registered-event-item button');
    expect(cancel?.getAttribute('aria-label')).toBe('Cancel registration for Robotics Night');

    cancel!.click();

    expect(eventService.cancelRegistration).toHaveBeenCalledWith('e1');
  });

  it('marks a waitlisted registration as waitlisted, not confirmed', () => {
    (eventService['getUserRegistration'] as jest.Mock).mockReturnValue({
      id: 'r', eventId: 'e1', userId: 'u1', status: 'waitlisted', waitlistPosition: 2, registeredAt: new Date(),
    });
    registrations.set([...registrations()]);
    fixture.detectChanges();

    const stamp = el.querySelector('.registered-event-item .stamp')?.textContent ?? '';
    expect(stamp).toContain('Waitlisted #2');
    expect(stamp).not.toContain('Confirmed');
  });

  it('does not recommend a club the user already belongs to', () => {
    const recommended = el.querySelector('.recommended-clubs-list')?.textContent ?? '';
    expect(recommended).toContain('Quant Society');
    expect(recommended).not.toContain('Club mine');
  });

  it('does not recommend a club the user already asked to join, or one still awaiting approval', () => {
    allClubs.set([
      makeClub('open', { name: 'Quant Society' }),
      makeClub('asked', { name: 'Debate Union', myMembershipStatus: 'pending' }),
      makeClub('declined', { name: 'Rowing Club', myMembershipStatus: 'rejected' }),
      makeClub('review', { name: 'My New Club', approvalStatus: 'pending', createdBy: 'u1' }),
    ]);
    fixture.detectChanges();

    const recommended = el.querySelector('.recommended-clubs-list')?.textContent ?? '';
    expect(recommended).toContain('Quant Society');
    for (const hidden of ['Debate Union', 'Rowing Club', 'My New Club']) expect(recommended).not.toContain(hidden);
  });

  it('cancelRegistration calls the service and only then reports success', async () => {
    let finish!: () => void;
    eventService.cancelRegistration.mockReturnValue(new Promise<void>(r => (finish = r)));

    const pending = component.cancelRegistration(registrations()[0]!);
    expect(eventService.cancelRegistration).toHaveBeenCalledWith('e1');
    expect(toast.success).not.toHaveBeenCalled();

    finish();
    await pending;
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('cancelRegistration reports a failure as an error', async () => {
    eventService.cancelRegistration.mockRejectedValue({ error: { message: 'Too late to cancel' } });

    await component.cancelRegistration(registrations()[0]!);

    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'Too late to cancel');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('joinClub calls the service and reports an active join', async () => {
    await component.joinClub(allClubs()[1]!);

    expect(clubService.joinClub).toHaveBeenCalledWith('open');
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('joinClub says "requested", not "joined", when the club needs approval', async () => {
    clubService.joinClub.mockResolvedValue(membership('open', 'pending'));

    await component.joinClub(allClubs()[1]!);

    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('joinClub reports a failure as an error', async () => {
    clubService.joinClub.mockRejectedValue({ error: { message: 'Already a member' } });

    await component.joinClub(allClubs()[1]!);

    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'Already a member');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('reports a section that failed to load', async () => {
    (clubService['getMyClubs'] as jest.Mock).mockRejectedValue({ error: { message: 'Down' } });
    toast.error.mockClear();

    await component.load();

    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
