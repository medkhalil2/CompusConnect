import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, Subject } from 'rxjs';
import { EventsComponent } from './events.component';
import { EventService } from '../../core/services/event.service';
import { Event } from '../../core/models';

function makeEvent(id: string, title: string, daysOut: number): Event {
  const start = new Date();
  start.setDate(start.getDate() + daysOut);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return {
    id,
    title,
    description: `${title} description`,
    category: 'workshop',
    status: 'published',
    startDate: start,
    endDate: end,
    location: 'Hall',
    isOnline: false,
    maxCapacity: 100,
    currentRegistrations: 10,
    waitlistEnabled: true,
    tags: ['tag'],
    organizerId: 'user-1',
    organizerName: 'Organizer',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Event;
}

describe('EventsComponent', () => {
  let component: EventsComponent;
  const events = [
    makeEvent('a', 'Alpha Workshop', 3),
    makeEvent('b', 'Beta Summit', 10),
    makeEvent('c', 'Gamma Lab', 20),
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        {
          provide: EventService,
          useValue: {
            getEvents: jest.fn().mockResolvedValue({
              data: events,
              total: events.length,
              page: 1,
              limit: 12,
              totalPages: 1,
            }),
          },
        },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(EventsComponent);
    component = fixture.componentInstance;
    await component.ngOnInit();
  });

  it('renders the loaded events instead of an empty grid', () => {
    // Regression: ngOnInit loaded events but never seeded filteredEvents,
    // so the page always reported "0 Confirmed Events".
    expect(component.filteredEvents().length).toBe(3);
    expect(component.pagedEvents().length).toBe(3);
  });

  it('sorts soonest-first by default', () => {
    expect(component.filteredEvents().map(e => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('honours the latest-first date order', () => {
    // Regression: the date dropdown called applyFilters() but no sort ran.
    component.selectedDateOrder = 'latest';
    component.applyFilters();
    expect(component.filteredEvents().map(e => e.id)).toEqual(['c', 'b', 'a']);
  });

  it('filters by search query', () => {
    component.searchQuery = 'beta';
    component.applyFilters();
    expect(component.filteredEvents().map(e => e.id)).toEqual(['b']);
  });

  it('restores the full list when filters are cleared', () => {
    component.searchQuery = 'beta';
    component.applyFilters();
    component.clearFilters();
    expect(component.filteredEvents().length).toBe(3);
  });

  it('reports a single page for a short result set', () => {
    expect(component.totalPages()).toBe(1);
    expect(component.pageNumbers()).toEqual([1]);
  });

  it('pages through a longer result set', () => {
    component.events.set(Array.from({ length: 30 }, (_, i) => makeEvent(`e${i}`, `Event ${i}`, i + 1)));
    component.applyFilters();

    expect(component.totalPages()).toBe(3);
    expect(component.pagedEvents().length).toBe(12);

    component.goToPage(3);
    expect(component.currentPage()).toBe(3);
    expect(component.pagedEvents().length).toBe(6);
  });

  it('clamps out-of-range page requests', () => {
    component.goToPage(99);
    expect(component.currentPage()).toBe(1);
    component.goToPage(-5);
    expect(component.currentPage()).toBe(1);
  });

  it('unsubscribes from queryParams on destroy', async () => {
    const params$ = new Subject<Record<string, string>>();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        { provide: EventService, useValue: { getEvents: jest.fn().mockResolvedValue({ data: events, total: 3, page: 1, limit: 12, totalPages: 1 }) } },
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EventsComponent);
    await fixture.componentInstance.ngOnInit();
    expect(params$.observed).toBe(true);

    fixture.destroy();

    expect(params$.observed).toBe(false);
  });

  it('shows a load error rather than an unhandled rejection when events cannot be fetched', async () => {
    const getEvents = TestBed.inject(EventService).getEvents as jest.Mock;
    getEvents.mockRejectedValue({ error: { message: 'down' } });

    await component.load();

    expect(component.loadError()).toBe('down');
  });

  it('pulls the current page back in range when filters shrink results', () => {
    component.events.set(Array.from({ length: 30 }, (_, i) => makeEvent(`e${i}`, `Event ${i}`, i + 1)));
    component.applyFilters();
    component.goToPage(3);

    component.searchQuery = 'Event 1';
    component.applyFilters();

    expect(component.currentPage()).toBeLessThanOrEqual(component.totalPages());
  });
});
