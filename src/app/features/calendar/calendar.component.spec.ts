import { signal, WritableSignal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CalendarComponent } from './calendar.component';
import { EventService } from '../../core/services/event.service';
import { ToastService } from '../../core/services/toast.service';
import { Event, EventRegistration } from '../../core/models';

function makeEvent(id: string, start: Date, over: Partial<Event> = {}): Event {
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

function registration(eventId: string, status: EventRegistration['status'] = 'confirmed'): EventRegistration {
  return { id: `r-${eventId}`, eventId, userId: 'u1', status, registeredAt: new Date() };
}

describe('CalendarComponent', () => {
  let fixture: ComponentFixture<CalendarComponent>;
  let component: CalendarComponent;
  let el: HTMLElement;
  let events: WritableSignal<Event[]>;
  let registered: WritableSignal<Set<string>>;
  let eventService: {
    events: () => Event[];
    isRegistered: (id: string) => boolean;
    getEvents: jest.Mock;
    loadMyRegistrations: jest.Mock;
    registerForEvent: jest.Mock;
  };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock; warning: jest.Mock };

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(CalendarComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    // Pin the month so the grid is deterministic whatever day the suite runs on.
    component.currentMonth.set(new Date(2025, 9, 1));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const cellFor = (day: number): HTMLElement | undefined =>
    Array.from(el.querySelectorAll<HTMLElement>('.calendar-cell:not(.not-current)')).find(
      c => c.querySelector('.day-number, .today-badge')?.textContent?.match(/\d+/)?.[0] === String(day),
    );

  afterEach(() => jest.restoreAllMocks());

  beforeEach(async () => {
    // The fixtures are October 2025 events: "now" is early October 2025 so they are still open for RSVP.
    jest.spyOn(Date, 'now').mockReturnValue(new Date(2025, 9, 10).getTime());
    events = signal<Event[]>([]);
    registered = signal(new Set<string>());
    eventService = {
      events,
      isRegistered: (id: string) => registered().has(id),
      getEvents: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 100, totalPages: 1 }),
      loadMyRegistrations: jest.fn().mockResolvedValue([]),
      registerForEvent: jest.fn(),
    };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [CalendarComponent],
      providers: [
        provideRouter([]),
        { provide: EventService, useValue: eventService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
  });

  it('prevMonth and nextMonth rebuild the grid for the adjacent month', async () => {
    await create();
    expect(el.querySelector('.current-month-label')?.textContent).toContain('October 2025');
    expect(component.calendarDays().filter(d => d.isCurrentMonth)).toHaveLength(31);

    component.nextMonth();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('.current-month-label')?.textContent).toContain('November 2025');
    const days = component.calendarDays();
    expect(days.filter(d => d.isCurrentMonth)).toHaveLength(30);
    // November 1st 2025 is a Saturday: the grid starts on the Sunday before it.
    expect(days[0]!.date.getMonth()).toBe(9);
    expect(days[0]!.date.getDate()).toBe(26);
    expect(days[6]!.date.getDate()).toBe(1);

    component.prevMonth();
    component.prevMonth();
    fixture.detectChanges();
    expect(el.querySelector('.current-month-label')?.textContent).toContain('September 2025');
    expect(component.calendarDays().filter(d => d.isCurrentMonth)).toHaveLength(30);
  });

  it('loads the events of the visible month from the server', async () => {
    await create();
    eventService.getEvents.mockClear();
    component.nextMonth();
    await fixture.whenStable();

    const filters = eventService.getEvents.mock.calls[0]![0] as { dateFrom: Date; dateTo: Date };
    expect(filters.dateFrom.getTime()).toBeLessThanOrEqual(new Date(2025, 10, 1).getTime());
    expect(filters.dateTo.getTime()).toBeGreaterThanOrEqual(new Date(2025, 10, 30, 23, 59).getTime());
    expect(eventService.loadMyRegistrations).toHaveBeenCalled();
  });

  it('renders the signed-in user registered events in the correct day cells', async () => {
    events.set([
      makeEvent('a', new Date(2025, 9, 14, 10, 0), { title: 'Registered Talk' }),
      makeEvent('b', new Date(2025, 9, 21, 15, 0), { title: 'Open Workshop', category: 'workshop' }),
    ]);
    registered.set(new Set(['a']));
    await create();

    expect(cellFor(14)?.textContent).toContain('Registered Talk');
    expect(cellFor(21)?.textContent).toContain('Open Workshop');
    expect(cellFor(15)?.querySelectorAll('.event-chip')).toHaveLength(0);

    component.onlyRegistered.set(true);
    fixture.detectChanges();
    expect(cellFor(14)?.textContent).toContain('Registered Talk');
    expect(cellFor(21)?.textContent).not.toContain('Open Workshop');
  });

  it('rsvp calls the service rather than showing a toast', async () => {
    events.set([makeEvent('b', new Date(2025, 9, 21, 15, 0), { title: 'Open Workshop' })]);
    eventService.registerForEvent.mockImplementation(async (id: string) => {
      registered.set(new Set([id]));
      return registration(id);
    });
    await create();

    cellFor(21)!.click();
    fixture.detectChanges();
    const rsvp = el.querySelector<HTMLButtonElement>('.insp-event-card button.btn-primary');
    expect(rsvp?.textContent).toContain('RSVP');
    expect(toast.success).not.toHaveBeenCalled();

    rsvp!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(eventService.registerForEvent).toHaveBeenCalledWith('b');
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(el.querySelector('.insp-event-card button.btn-primary')).toBeNull();
    expect(el.querySelector('.insp-event-card')?.textContent).toContain('Registered');
  });

  it('rsvp reports a failure instead of a success', async () => {
    events.set([makeEvent('b', new Date(2025, 9, 21, 15, 0))]);
    eventService.registerForEvent.mockRejectedValue({ error: { message: 'Event is full' } });
    await create();

    cellFor(21)!.click();
    fixture.detectChanges();
    await component.rsvp(events()[0]!);

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), 'Event is full');
  });

  it('has no iCal subscribe button', async () => {
    await create();
    const text = el.textContent ?? '';
    expect(text).not.toMatch(/ical|webcal|subscribe/i);
    expect(el.querySelector('[aria-label*="Subscribe" i]')).toBeNull();
    expect((component as unknown as Record<string, unknown>)['subscribeFeed']).toBeUndefined();
  });

  it('reports a month that failed to load rather than showing an empty month as truth', async () => {
    eventService.getEvents.mockRejectedValue({ error: { message: 'Down' } });
    await create();
    expect(toast.error).toHaveBeenCalled();
  });
});
