import { signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { EventDetailComponent } from './event-detail.component';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Event, EventRegistration, User } from '../../../core/models';

function makeEvent(over: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    title: 'Real Event',
    description: 'The real description from the server',
    category: 'workshop',
    status: 'published',
    startDate: new Date('2030-03-14T10:00:00Z'),
    endDate: new Date('2030-03-14T16:00:00Z'),
    location: 'Hall 1',
    isOnline: false,
    maxCapacity: 60,
    currentRegistrations: 48,
    waitlistEnabled: true,
    tags: [],
    organizerId: 'organizer-1',
    organizerName: 'Organizer',
    agenda: [{ time: '09:00 AM', duration: '30 Min', title: 'Seeded agenda item', location: 'Room A' }],
    speakers: [{ name: 'Seeded Speaker', role: 'Prof', org: 'Org', avatarUrl: 'https://img/x.png' }],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  } as Event;
}

function reg(over: Partial<EventRegistration>): EventRegistration {
  return { id: 'r1', eventId: 'evt-1', userId: 'u1', status: 'confirmed', registeredAt: new Date(), ...over };
}

function httpError(status: number, message: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { code: 'X', message } });
}

describe('EventDetailComponent', () => {
  let fixture: ComponentFixture<EventDetailComponent>;
  let component: EventDetailComponent;
  let el: HTMLElement;
  let eventService: {
    getEvent: jest.Mock;
    registerForEvent: jest.Mock;
    loadMyRegistrations: jest.Mock;
    getUserRegistration: jest.Mock;
    getEventRegistrations: jest.Mock;
  };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock };
  let user: ReturnType<typeof signal<User | null>>;
  let role: ReturnType<typeof signal<string>>;

  async function setup(routeId: string | null, opts: { event?: Event | null } = {}): Promise<void> {
    eventService = {
      getEvent: jest.fn().mockResolvedValue(opts.event === undefined ? makeEvent() : opts.event),
      registerForEvent: jest.fn(),
      loadMyRegistrations: jest.fn().mockResolvedValue([]),
      getUserRegistration: jest.fn().mockReturnValue(null),
      getEventRegistrations: jest.fn().mockResolvedValue([]),
    };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
    user = signal<User | null>({ id: 'student-1', firstName: 'S', lastName: 'T', role: 'student' } as User);
    role = signal('student');
    const auth = {
      currentUser: user,
      isAuthenticated: () => user() !== null,
      isAdmin: () => role() === 'admin',
      canManageClub: () => false,
    };
    await TestBed.configureTestingModule({
      imports: [EventDetailComponent],
      providers: [
        provideRouter([]),
        { provide: EventService, useValue: eventService },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventDetailComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('confirmRsvp calls EventService.registerForEvent and shows the returned ticket code', async () => {
    await setup('evt-1');
    eventService.registerForEvent.mockResolvedValue(reg({ status: 'confirmed', ticketCode: 'REG-ABCD1234' }));

    await component.confirmRsvp();

    expect(eventService.registerForEvent).toHaveBeenCalledWith('evt-1');
    expect(toast.success).toHaveBeenCalledTimes(1);
    const message = toast.success.mock.calls[0].join(' ');
    expect(message).toContain('REG-ABCD1234');
    expect(message).not.toContain('REG-8921');
  });

  it('confirmRsvp shows the waitlist position when the server waitlists the caller', async () => {
    await setup('evt-1');
    eventService.registerForEvent.mockResolvedValue(reg({ status: 'waitlisted', waitlistPosition: 3 }));

    await component.confirmRsvp();

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.info.mock.calls[0].join(' ')).toContain('#3');
  });

  it('confirmRsvp surfaces a server error instead of a success toast', async () => {
    await setup('evt-1');
    eventService.registerForEvent.mockRejectedValue(httpError(409, 'You are already registered for this event'));

    await component.confirmRsvp();

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error.mock.calls[0].join(' ')).toContain('already registered');
    expect(component.submitting()).toBe(false);
  });

  it('disables the RSVP button while the request is in flight', async () => {
    await setup('evt-1');
    let finish!: (r: EventRegistration) => void;
    eventService.registerForEvent.mockReturnValue(new Promise<EventRegistration>(r => (finish = r)));
    const button = () => el.querySelector<HTMLButtonElement>('[data-testid="rsvp-button"]')!;
    expect(button().disabled).toBe(false);

    const pending = component.confirmRsvp();
    fixture.detectChanges();
    expect(button().disabled).toBe(true);

    // A second click while in flight must not send a second request.
    await component.confirmRsvp();
    expect(eventService.registerForEvent).toHaveBeenCalledTimes(1);

    finish(reg({ ticketCode: 'REG-1' }));
    await pending;
    fixture.detectChanges();
    expect(component.submitting()).toBe(false);
  });

  it('renders a not-found view when the route id matches no event, and fabricates no id', async () => {
    await setup('does-not-exist', { event: null });

    expect(eventService.getEvent).toHaveBeenCalledWith('does-not-exist');
    expect(el.querySelector('[data-testid="event-not-found"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="rsvp-button"]')).toBeNull();
  });

  it('renders not-found, with no lookup at all, when the route has no id', async () => {
    await setup(null);

    expect(eventService.getEvent).not.toHaveBeenCalled();
    expect(el.querySelector('[data-testid="event-not-found"]')).not.toBeNull();
  });

  it('renders a retryable error, not not-found, when the load fails', async () => {
    await setup('evt-1');
    eventService.getEvent.mockRejectedValueOnce(httpError(500, 'boom'));
    await component.retry();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="event-load-error"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="event-not-found"]')).toBeNull();
  });

  it('hides the organizer tools from a student', async () => {
    await setup('evt-1');
    expect(el.querySelector('[data-testid="organizer-tools"]')).toBeNull();
  });

  it('shows the organizer tools to the event organizer', async () => {
    await setup('evt-1', { event: makeEvent({ organizerId: 'student-1' }) });
    expect(el.querySelector('[data-testid="organizer-tools"]')).not.toBeNull();
  });

  it("states the server's registration status instead of an invented admission price", async () => {
    await setup('evt-1', { event: makeEvent({ statusLabel: 'Few Spots Left' }) });
    expect(el.textContent).not.toContain('Free Admission');
    expect(el.querySelector('[data-testid="registration-status"]')?.textContent?.trim()).toBe('Few Spots Left');
  });

  it('renders the served agenda and speakers rather than a hardcoded copy', async () => {
    await setup('evt-1');
    const text = el.textContent ?? '';
    expect(text).toContain('Seeded agenda item');
    expect(text).toContain('Seeded Speaker');
    expect(text).not.toContain('Marcus Vance');
    expect(text).toContain('The real description from the server');
  });
});
