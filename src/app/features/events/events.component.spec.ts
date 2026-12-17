import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import { EventsComponent } from './events.component';
import { EventService } from '../../core/services/event.service';
import { Event, EventFilters, PaginatedResponse } from '../../core/models';

function makeEvent(id: string, title: string, daysOut: number, over: Partial<Event> = {}): Event {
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
    organizerName: 'Dr. Organizer',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

const page = (data: Event[], over: Partial<PaginatedResponse<Event>> = {}): PaginatedResponse<Event> => ({
  data,
  total: data.length,
  page: 1,
  limit: 12,
  totalPages: 1,
  ...over,
});

describe('EventsComponent', () => {
  let fixture: ComponentFixture<EventsComponent>;
  let component: EventsComponent;
  let el: HTMLElement;
  let getEvents: jest.Mock<Promise<PaginatedResponse<Event>>, [EventFilters]>;
  let params$: BehaviorSubject<Record<string, string>>;
  const events = [makeEvent('a', 'Alpha Workshop', 3), makeEvent('b', 'Beta Summit', 10), makeEvent('c', 'Gamma Lab', 20)];

  /** The filters of the most recent request. */
  const lastQuery = () => getEvents.mock.calls.at(-1)![0];

  /** Lets the mocked requests settle (native `await` is invisible to zone), then re-renders. */
  async function render(): Promise<void> {
    await fixture.whenStable();
    await new Promise(r => setTimeout(r));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    getEvents = jest.fn().mockResolvedValue(page(events, { total: 30, totalPages: 3 }));
    params$ = new BehaviorSubject<Record<string, string>>({});
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        provideRouter([]),
        { provide: EventService, useValue: { getEvents } },
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventsComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges(); // runs ngOnInit, which loads the first page
    await render();
  });

  it('asks the server for one page of upcoming published events, soonest first', () => {
    expect(getEvents).toHaveBeenCalledTimes(1);
    const query = lastQuery();
    expect(query).toMatchObject({ status: 'published', sortBy: 'startDate', sortOrder: 'asc', page: 1, limit: 12 });
    // Past events are not listed first: the list starts now.
    expect(Math.abs(query.dateFrom!.getTime() - Date.now())).toBeLessThan(5_000);
    expect(component.events().map(e => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('reports the server total, not the length of the page it is showing', () => {
    expect(el.querySelector('[data-testid="events-total"]')?.textContent).toContain('30 upcoming events');
    expect(el.querySelector('[data-testid="events-range"]')?.textContent).toContain('Showing 3 of 30 events');
    expect(component.pageNumbers()).toEqual([1, 2, 3]);
  });

  it('pages on the server', async () => {
    getEvents.mockResolvedValue(page([makeEvent('m', 'Middle', 40)], { page: 2, total: 30, totalPages: 3 }));

    await component.goToPage(2);

    expect(lastQuery()).toMatchObject({ page: 2, limit: 12 });
    expect(component.currentPage()).toBe(2);
    expect(component.events().map(e => e.id)).toEqual(['m']);
  });

  it('does not request a page outside the range the server reported', async () => {
    await component.goToPage(99);
    await component.goToPage(0);
    expect(getEvents).toHaveBeenCalledTimes(1);
  });

  it('sends the search and category to the server and starts again from page 1', async () => {
    await component.goToPage(3);
    component.searchQuery = '  robotics ';
    component.selectedCategory = 'career';

    await component.applyFilters();

    expect(lastQuery()).toMatchObject({ search: 'robotics', category: 'career', page: 1 });
  });

  it('asks the server for latest-first when that order is chosen', async () => {
    component.selectedDateOrder = 'latest';
    await component.applyFilters();
    expect(lastQuery()).toMatchObject({ sortBy: 'startDate', sortOrder: 'desc' });
  });

  it('waits for typing to pause before searching', async () => {
    component.searchQuery = 'r';
    component.onSearchInput();
    component.searchQuery = 'ro';
    component.onSearchInput();
    component.searchQuery = 'rob';
    component.onSearchInput();
    expect(getEvents).toHaveBeenCalledTimes(1);

    await new Promise(r => setTimeout(r, 400));

    expect(getEvents).toHaveBeenCalledTimes(2);
    expect(lastQuery()).toMatchObject({ search: 'rob' });
  });

  it('keeps the newest answer when an older request returns after it', async () => {
    let finishOld!: (p: PaginatedResponse<Event>) => void;
    getEvents.mockReturnValueOnce(new Promise(r => (finishOld = r)));
    const old = component.goToPage(2);
    getEvents.mockResolvedValueOnce(page([makeEvent('new', 'Newest', 5)]));
    await component.applyFilters();

    finishOld(page([makeEvent('stale', 'Stale', 5)], { page: 2 }));
    await old;

    expect(component.events().map(e => e.id)).toEqual(['new']);
  });

  it("runs the header's ?q= search on the server", async () => {
    params$.next({ q: 'quantum' });
    await render();
    expect(lastQuery()).toMatchObject({ search: 'quantum', page: 1 });
  });

  it('credits the real organizer when an event names no host or club, and invents no capacity', async () => {
    getEvents.mockResolvedValue(page([makeEvent('u', 'Open Mic', 2, { maxCapacity: undefined, currentRegistrations: 4 })]));
    await component.applyFilters();
    await render();

    const text = el.textContent ?? '';
    expect(text).toContain('Host: Dr. Organizer');
    expect(text).not.toContain('ACM Student Chapter');
    expect(text).toContain('4 registered');
    expect(text).not.toContain('4/ registered');
  });

  it('shows a load error rather than an unhandled rejection when events cannot be fetched', async () => {
    getEvents.mockRejectedValue({ error: { message: 'down' } });

    await component.applyFilters();

    expect(component.loadError()).toBe('down');
  });

  it('unsubscribes from queryParams on destroy', async () => {
    const subject = new Subject<Record<string, string>>();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        provideRouter([]),
        { provide: EventService, useValue: { getEvents: jest.fn().mockResolvedValue(page(events)) } },
        { provide: ActivatedRoute, useValue: { queryParams: subject } },
      ],
    }).compileComponents();
    const other = TestBed.createComponent(EventsComponent);
    await other.componentInstance.ngOnInit();
    expect(subject.observed).toBe(true);

    other.destroy();

    expect(subject.observed).toBe(false);
  });
});
