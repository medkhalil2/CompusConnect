import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AnnouncementFormComponent } from './announcement-form.component';
import { AuthService } from '../../../core/services/auth.service';
import { ClubService } from '../../../core/services/club.service';
import { EventService } from '../../../core/services/event.service';
import { ToastService } from '../../../core/services/toast.service';
import type { AnnouncementDto } from '../../../core/api/dto';
import { Club, Event, User, UserRole } from '../../../core/models';

/** The server's `objectId` and `z.iso.datetime({ offset: true })` shapes. */
const OBJECT_ID = /^[0-9a-f]{24}$/i;
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
/** Keys `createAnnouncementSchema` accepts; anything else the client sends is a field it invented. */
const CREATE_KEYS = ['title', 'content', 'type', 'clubId', 'eventId', 'priority', 'isPinned', 'publishAt', 'expireAt', 'attachments'];

const CLUB_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const OTHER_CLUB_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const EVENT_ID = 'cccccccccccccccccccccccc';

const club = (id: string, name: string) => ({ id, name, approvalStatus: 'approved' }) as Club;
const event = (id: string, title: string) => ({ id, title, status: 'published', startDate: new Date('2030-01-01T10:00:00Z') }) as Event;

const annDto = (over: Partial<AnnouncementDto> = {}): AnnouncementDto => ({
  id: 'new',
  title: 'T',
  content: 'C',
  type: 'global',
  priority: 'normal',
  authorId: 'u1',
  authorName: 'A B',
  authorRole: 'faculty',
  isPinned: false,
  publishAt: '2026-12-17T10:00:00.000Z',
  createdAt: '2026-12-17T10:00:00.000Z',
  updatedAt: '2026-12-17T10:00:00.000Z',
  ...over,
});

interface Persona {
  role: UserRole;
  clubRoles?: Record<string, 'member' | 'officer' | 'president'>;
  myClubs?: Club[];
  organized?: Event[];
}

describe('AnnouncementFormComponent', () => {
  let component: AnnouncementFormComponent;
  let http: HttpTestingController;
  let navigate: jest.SpyInstance;
  let toast: { error: jest.Mock; success: jest.Mock };
  let clubs: { getMyClubs: jest.Mock; getClubs: jest.Mock };
  let events: { getMyOrganizedEvents: jest.Mock; getEvents: jest.Mock };

  async function setup(persona: Persona, routeId: string | null = null): Promise<void> {
    const user = { id: 'u1', firstName: 'A', lastName: 'B', role: persona.role } as User;
    const clubRoles = persona.clubRoles ?? {};
    const auth = {
      currentUser: signal(user),
      clubRoles: signal(clubRoles),
      isAdmin: () => persona.role === 'admin',
      isFaculty: () => persona.role === 'faculty',
    };
    clubs = {
      getMyClubs: jest.fn().mockResolvedValue(persona.myClubs ?? []),
      getClubs: jest.fn().mockResolvedValue({ data: persona.myClubs ?? [], total: 0, page: 1, limit: 100, totalPages: 1 }),
    };
    events = {
      getMyOrganizedEvents: jest.fn().mockResolvedValue(persona.organized ?? []),
      getEvents: jest.fn().mockResolvedValue({ data: persona.organized ?? [], total: 0, page: 1, limit: 100, totalPages: 1 }),
    };
    toast = { error: jest.fn(), success: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [AnnouncementFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: ClubService, useValue: clubs },
        { provide: EventService, useValue: events },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnnouncementFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await component.optionsLoaded;
  }

  afterEach(() => http.verify());

  /** Submits and returns the body that went over the wire. */
  async function submit(): Promise<Record<string, unknown>> {
    const done = component.onSubmit();
    const req = http.expectOne('/api/announcements');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as Record<string, unknown>;
    req.flush(annDto({ type: body['type'] as AnnouncementDto['type'] }));
    await done;
    return body;
  }

  it('posts a global announcement in the shape the server schema accepts, with no clubId or eventId key', async () => {
    await setup({ role: 'faculty' });
    component.announcementForm.patchValue({ title: 'Library hours', content: 'Open late in finals week.', type: 'global' });

    const body = await submit();

    expect(Object.keys(body).every(k => CREATE_KEYS.includes(k))).toBe(true);
    expect(body).not.toHaveProperty('clubId');
    expect(body).not.toHaveProperty('eventId');
    expect(body).toEqual({
      title: 'Library hours',
      content: 'Open late in finals week.',
      type: 'global',
      priority: 'normal',
      isPinned: false,
      publishAt: expect.stringMatching(ISO_WITH_OFFSET),
    });
    expect(navigate).toHaveBeenCalledWith(['/announcements']);
  });

  it('offers faculty the campus-wide types only, and no club or event type without a club or event to post to', async () => {
    await setup({ role: 'faculty' });
    expect(component.typeOptions()).toEqual(['global', 'academic', 'emergency']);
  });

  it('offers a club officer only the club type, defaults to it, and lists only the clubs they run', async () => {
    await setup({
      role: 'student',
      clubRoles: { [CLUB_ID]: 'officer', [OTHER_CLUB_ID]: 'member' },
      myClubs: [club(CLUB_ID, 'Robotics'), club(OTHER_CLUB_ID, 'Chess')],
    });

    expect(component.typeOptions()).toEqual(['club']);
    expect(component.announcementForm.get('type')!.value).toBe('club');
    expect(component.clubOptions().map(c => c.name)).toEqual(['Robotics']);
  });

  it('sends the chosen clubId, a server-shaped ObjectId, for a club announcement', async () => {
    await setup({ role: 'student', clubRoles: { [CLUB_ID]: 'president' }, myClubs: [club(CLUB_ID, 'Robotics')] });
    component.announcementForm.patchValue({ title: 'Meetup', content: 'Thursday', clubId: CLUB_ID });

    const body = await submit();

    expect(body).toMatchObject({ type: 'club', clubId: CLUB_ID });
    expect(body['clubId']).toMatch(OBJECT_ID);
    expect(body).not.toHaveProperty('eventId');
  });

  it('will not submit a club announcement until a club is chosen', async () => {
    await setup({ role: 'admin', myClubs: [club(CLUB_ID, 'Robotics')] });
    component.announcementForm.patchValue({ title: 'T', content: 'C', type: 'club', clubId: '' });

    expect(component.announcementForm.invalid).toBe(true);
    await component.onSubmit();
    http.expectNone('/api/announcements');
  });

  it("offers the event type to an event's organizer and sends eventId, never clubId", async () => {
    await setup({ role: 'faculty', organized: [event(EVENT_ID, 'Robotics Night')] });
    expect(component.typeOptions()).toEqual(['global', 'event', 'academic', 'emergency']);

    component.announcementForm.patchValue({ title: 'Room change', content: 'Hall B', type: 'event' });
    expect(component.announcementForm.invalid).toBe(true);
    component.announcementForm.patchValue({ eventId: EVENT_ID });

    const body = await submit();

    expect(body).toMatchObject({ type: 'event', eventId: EVENT_ID });
    expect(body).not.toHaveProperty('clubId');
  });

  it('lets an admin post to any approved club', async () => {
    await setup({ role: 'admin', myClubs: [club(CLUB_ID, 'Robotics'), { ...club(OTHER_CLUB_ID, 'Pending Club'), approvalStatus: 'pending' }] });

    expect(clubs.getClubs).toHaveBeenCalled();
    expect(component.clubOptions().map(c => c.name)).toEqual(['Robotics']);
    expect(component.typeOptions()).toContain('club');
  });

  it('edits only what may change after publishing: no type, club or event goes over the wire', async () => {
    await setup({ role: 'faculty' }, 'a1');
    // The form loads the announcement it edits.
    http.expectOne('/api/announcements/a1').flush(annDto({ id: 'a1', type: 'club', clubId: CLUB_ID, clubName: 'Robotics', title: 'Old' }));
    await component.loaded;
    expect(component.announcementForm.get('title')!.value).toBe('Old');

    component.announcementForm.patchValue({ title: 'New title' });
    const done = component.onSubmit();
    const req = http.expectOne('/api/announcements/a1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      title: 'New title',
      content: 'C',
      priority: 'normal',
      isPinned: false,
      publishAt: '2026-12-17T10:00:00.000Z',
      expireAt: null,
    });
    req.flush(annDto({ id: 'a1', title: 'New title' }));
    await done;
    expect(component.announcementForm.get('type')!.disabled).toBe(true);
  });
});
