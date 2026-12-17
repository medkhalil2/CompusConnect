import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { EventFormComponent } from './event-form.component';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ClubService } from '../../../core/services/club.service';
import { ToastService } from '../../../core/services/toast.service';
import { Club, Event, UserRole } from '../../../core/models';

interface Persona {
  role: UserRole;
  clubRoles?: Record<string, 'member' | 'officer' | 'president'>;
  myClubs?: Club[];
}

const club = (id: string, name: string) => ({ id, name, approvalStatus: 'approved' }) as Club;

describe('EventFormComponent', () => {
  let component: EventFormComponent;
  let eventService: { createEvent: jest.Mock; updateEvent: jest.Mock; getEvent: jest.Mock };
  let clubService: { getMyClubs: jest.Mock };
  let toast: { error: jest.Mock };

  /** `stored` opens the form on that event, as /events/:id/edit does. */
  async function setup(persona: Persona = { role: 'faculty' }, stored: Event | null = null): Promise<void> {
    const routeId = stored?.id ?? null;
    eventService = {
      createEvent: jest.fn().mockResolvedValue({ id: 'new' }),
      updateEvent: jest.fn().mockResolvedValue({ id: 'e1' }),
      getEvent: jest.fn().mockResolvedValue(stored),
    };
    clubService = { getMyClubs: jest.fn().mockResolvedValue(persona.myClubs ?? []) };
    toast = { error: jest.fn() };
    const auth = {
      currentUser: () => ({ id: 'u1', firstName: 'A', lastName: 'B', role: persona.role }),
      clubRoles: signal(persona.clubRoles ?? {}),
      isAdmin: () => persona.role === 'admin',
      isFaculty: () => persona.role === 'faculty',
    };
    await TestBed.configureTestingModule({
      imports: [EventFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: EventService, useValue: eventService },
        { provide: ClubService, useValue: clubService },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component = TestBed.createComponent(EventFormComponent).componentInstance;
    await component.ready;
  }

  beforeEach(() => setup());

  /** What a user types into the two datetime-local inputs: local wall-clock times. */
  function fillValid(start = '2030-01-01T10:00', end = '2030-01-01T12:00'): void {
    component.eventForm.patchValue({ title: 'T', description: 'D', location: 'L', startDate: start, endDate: end });
  }

  it('accepts a complete, consistent form', () => {
    fillValid();
    expect(component.eventForm.valid).toBe(true);
  });

  it('accepts a same-day event and sends its real start and end times', async () => {
    fillValid('2030-03-14T18:30', '2030-03-14T21:00');
    expect(component.eventForm.valid).toBe(true);

    await component.onSubmit();

    const body = eventService.createEvent.mock.calls[0][0];
    expect(body.startDate).toEqual(new Date(2030, 2, 14, 18, 30));
    expect(body.endDate).toEqual(new Date(2030, 2, 14, 21, 0));
    expect(body.endDate.getTime() - body.startDate.getTime()).toBe(150 * 60_000);
  });

  it('rejects a form whose end is not after its start', () => {
    fillValid();
    component.eventForm.patchValue({ endDate: '2030-01-01T10:00' });
    expect(component.eventForm.get('endDate')!.hasError('dateRange')).toBe(true);
    expect(component.eventForm.invalid).toBe(true);

    component.eventForm.patchValue({ endDate: '2029-12-31T10:00' });
    expect(component.eventForm.invalid).toBe(true);
  });

  it('re-validates the end when the start moves past it', () => {
    fillValid();
    component.eventForm.patchValue({ startDate: '2030-01-02T10:00' });
    expect(component.eventForm.get('endDate')!.hasError('dateRange')).toBe(true);
  });

  it('requires meetingUrl when isOnline is checked', () => {
    fillValid();
    component.eventForm.patchValue({ isOnline: true });
    expect(component.eventForm.get('meetingUrl')!.hasError('required')).toBe(true);
    expect(component.eventForm.invalid).toBe(true);

    component.eventForm.patchValue({ meetingUrl: 'https://zoom.us/j/1' });
    expect(component.eventForm.valid).toBe(true);

    component.eventForm.patchValue({ isOnline: false, meetingUrl: '' });
    expect(component.eventForm.valid).toBe(true);
  });

  it('rejects a meetingUrl that is not a URL', () => {
    fillValid();
    component.eventForm.patchValue({ meetingUrl: 'not a url' });
    expect(component.eventForm.get('meetingUrl')!.hasError('url')).toBe(true);
  });

  it('rejects a maxCapacity below 1', () => {
    fillValid();
    for (const bad of [0, -3]) {
      component.eventForm.patchValue({ maxCapacity: bad });
      expect(component.eventForm.get('maxCapacity')!.hasError('min')).toBe(true);
    }
    component.eventForm.patchValue({ maxCapacity: 1 });
    expect(component.eventForm.valid).toBe(true);
    component.eventForm.patchValue({ maxCapacity: null });
    expect(component.eventForm.valid).toBe(true);
  });

  it('prevents a double submit while the form is saving', async () => {
    fillValid();
    let finish!: (e: Pick<Event, 'id'>) => void;
    eventService.createEvent.mockReturnValue(new Promise<Pick<Event, 'id'>>(r => (finish = r)));

    const first = component.onSubmit();
    await component.onSubmit();
    expect(eventService.createEvent).toHaveBeenCalledTimes(1);

    finish({ id: 'new' });
    await first;
    expect(component.loading()).toBe(false);
  });

  it('shows the server error and re-enables the form when saving fails', async () => {
    fillValid();
    eventService.createEvent.mockRejectedValue({ error: { code: 'INVALID_DATE_RANGE', message: 'endDate must be after startDate' } });

    await component.onSubmit();

    expect(toast.error.mock.calls[0].join(' ')).toContain('endDate must be after startDate');
    expect(component.loading()).toBe(false);
  });

  it('sends only the fields the server accepts: no meetingUrl in person, no clubId without a club, no organizer', async () => {
    fillValid();

    await component.onSubmit();

    const body = eventService.createEvent.mock.calls[0][0];
    for (const key of ['meetingUrl', 'clubId', 'organizerId', 'organizerName', 'currentRegistrations']) expect(body).not.toHaveProperty(key);
    expect(body).toMatchObject({ title: 'T', description: 'D', location: 'L', status: 'draft', tags: [] });
    // An empty capacity is sent as a present-but-empty key, which EventService puts on the wire as null: unlimited.
    expect('maxCapacity' in body && body.maxCapacity === undefined).toBe(true);
  });

  it('offers only draft and published on create, which is all the server accepts there', () => {
    expect(component.statuses()).toEqual(['draft', 'published']);
  });

  describe('club', () => {
    it('lists only the clubs a student runs, requires one, and sends it', async () => {
      TestBed.resetTestingModule();
      await setup({
        role: 'student',
        clubRoles: { c1: 'officer', c2: 'member', c3: 'president' },
        myClubs: [club('c1', 'Robotics'), club('c2', 'Chess'), club('c3', 'Debate')],
      });

      expect(component.clubOptions().map(c => c.name)).toEqual(['Robotics', 'Debate']);
      fillValid();
      expect(component.eventForm.get('clubId')!.hasError('required')).toBe(true);
      expect(component.eventForm.invalid).toBe(true);

      component.eventForm.patchValue({ clubId: 'c3' });
      await component.onSubmit();

      expect(eventService.createEvent.mock.calls[0][0]).toMatchObject({ clubId: 'c3' });
    });

    it("picks a student's only club for them", async () => {
      TestBed.resetTestingModule();
      await setup({ role: 'student', clubRoles: { c1: 'president' }, myClubs: [club('c1', 'Robotics')] });

      expect(component.eventForm.get('clubId')!.value).toBe('c1');
    });

    it('lets faculty create an event with no club, and omits the key', async () => {
      TestBed.resetTestingModule();
      await setup({ role: 'faculty', clubRoles: { c1: 'president' }, myClubs: [club('c1', 'Robotics')] });

      fillValid();
      expect(component.eventForm.valid).toBe(true);
      await component.onSubmit();

      expect(eventService.createEvent.mock.calls[0][0]).not.toHaveProperty('clubId');
    });
  });

  describe('editing', () => {
    it('shows the stored times in the inputs and offers every status', async () => {
      TestBed.resetTestingModule();
      const start = new Date(2030, 4, 2, 9, 15);
      const end = new Date(2030, 4, 2, 11, 45);
      const stored = { id: 'e1', title: 'T', description: 'D', category: 'academic', status: 'published', startDate: start, endDate: end, location: 'L', isOnline: false, waitlistEnabled: true, tags: [] } as unknown as Event;
      await setup({ role: 'faculty' }, stored);

      expect(eventService.getEvent).toHaveBeenCalledWith('e1');
      expect(component.eventForm.get('startDate')!.value).toBe('2030-05-02T09:15');
      expect(component.eventForm.get('endDate')!.value).toBe('2030-05-02T11:45');
      expect(component.statuses()).toEqual(['draft', 'published', 'cancelled', 'completed']);

      await component.onSubmit();
      const [, body] = eventService.updateEvent.mock.calls[0];
      expect(body.startDate).toEqual(start);
      expect(body).not.toHaveProperty('clubId');
    });
  });
});
