import { Injectable, computed, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Event, EventCategory, EventStatus, EventFilters, EventRegistration, PaginatedResponse } from '../models';
import { ApiClient, type ApiParams } from '../api/api-client.service';
import { toEvent, toPaginated, toRegistration } from '../api/mappers';
import type { EventDto, PaginatedDto, RegistrationDto } from '../api/dto';
import { AuthService } from './auth.service';
import { UserScoped, isNotFound, iso, seg, upsertById } from './service-support';

/** The largest page the server serves; "my events" and "club events" are not paged in the UI. */
const ALL = 100;

/** What the event form may send. The server sets the organizer, the counters and the viewer-specific fields. */
export type EventInput = Pick<Event, 'title' | 'description' | 'category' | 'startDate' | 'endDate' | 'location'> &
  Partial<Pick<Event,
    'clubId' | 'shortDescription' | 'status' | 'coverImageUrl' | 'isOnline' | 'meetingUrl' | 'maxCapacity' | 'waitlistEnabled'
    | 'tags' | 'host' | 'badge' | 'agenda' | 'speakers' | 'perks' | 'prerequisites'>>;

/** Dates become ISO strings; an unlimited capacity is `null` on the wire, never an absent key. */
function toBody(data: Partial<Event>): Record<string, unknown> {
  const { startDate, endDate, maxCapacity, ...rest } = data;
  return {
    ...rest,
    ...(startDate && { startDate: iso(startDate) }),
    ...(endDate && { endDate: iso(endDate) }),
    ...('maxCapacity' in data && { maxCapacity: maxCapacity ?? null }),
  };
}

function toQuery(filters: EventFilters): ApiParams {
  const { dateFrom, dateTo, ...rest } = filters;
  return { ...rest, dateFrom: dateFrom && iso(dateFrom), dateTo: dateTo && iso(dateTo) };
}

@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);

  /** Events seen so far. Viewer-specific fields (ticket code, status label) make this per-user. */
  private readonly cache = new UserScoped<Event[]>(this.auth, []);
  /** The signed-in user's own registrations, from `GET /me/registrations`. */
  private readonly registrations = new UserScoped<EventRegistration[]>(this.auth, []);

  readonly events = this.cache.value;

  /** Computed: upcoming events */
  readonly upcomingEvents = computed(() =>
    this.events()
      .filter(e => e.status === 'published' && new Date(e.startDate) > new Date())
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
  );

  /** Computed: the signed-in user's registered events. Empty while signed out or before `loadMyRegistrations`. */
  readonly myRegistrations = computed(() => {
    const events = this.events();
    return this.registrations.value()
      .filter(r => r.status !== 'cancelled')
      .map(r => events.find(e => e.id === r.eventId))
      .filter((e): e is Event => !!e);
  });

  /** Computed: events by category */
  readonly eventsByCategory = computed(() => {
    const grouped: Record<EventCategory, Event[]> = {
      academic: [], social: [], sports: [], cultural: [], career: [], workshop: [], other: []
    };
    this.events().forEach(e => {
      if (e.status === 'published') grouped[e.category].push(e);
    });
    return grouped;
  });

  private uid(): string | null {
    return this.auth.currentUser()?.id ?? null;
  }

  private remember(events: Event[], uid: string | null): void {
    this.cache.update(current => upsertById(current, events), uid);
  }

  /** Get paginated events with filters */
  async getEvents(filters: EventFilters = {}): Promise<PaginatedResponse<Event>> {
    const uid = this.uid();
    const res = toPaginated(await firstValueFrom(this.api.get<PaginatedDto<EventDto>>('/events', toQuery(filters))), toEvent);
    this.remember(res.data, uid);
    return res;
  }

  /** Get single event by ID. `null` means the server has no such event; every other failure rejects. */
  async getEvent(id: string): Promise<Event | null> {
    const uid = this.uid();
    try {
      const event = toEvent(await firstValueFrom(this.api.get<EventDto>(`/events/${seg(id)}`)));
      this.remember([event], uid);
      return event;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  /** Events the signed-in user organizes, in any status. */
  async getMyOrganizedEvents(): Promise<Event[]> {
    const uid = this.uid();
    const res = await firstValueFrom(this.api.get<PaginatedDto<EventDto>>('/events/mine', { limit: ALL }));
    const events = res.data.map(toEvent);
    this.remember(events, uid);
    return events;
  }

  /** Get events for a club */
  async getClubEvents(clubId: string): Promise<Event[]> {
    const uid = this.uid();
    const res = await firstValueFrom(this.api.get<PaginatedDto<EventDto>>(`/clubs/${seg(clubId)}/events`, { limit: ALL }));
    const events = res.data.map(toEvent);
    this.remember(events, uid);
    return events;
  }

  /** Load the signed-in user's registrations, and the events they point at, into the cache. */
  async loadMyRegistrations(): Promise<EventRegistration[]> {
    const uid = this.uid();
    const regs = (await firstValueFrom(this.api.get<RegistrationDto[]>('/me/registrations'))).map(toRegistration);
    this.registrations.set(regs, uid);
    const known = new Set(this.events().map(e => e.id));
    const missing = [...new Set(regs.map(r => r.eventId))].filter(id => !known.has(id));
    await Promise.all(missing.map(id => this.getEvent(id)));
    return regs;
  }

  /** Register the signed-in user. The server decides `confirmed` or `waitlisted`; the result carries which. */
  async registerForEvent(eventId: string): Promise<EventRegistration> {
    const uid = this.uid();
    const registration = toRegistration(await firstValueFrom(this.api.post<RegistrationDto>(`/events/${seg(eventId)}/register`)));
    this.registrations.update(current => [...current.filter(r => r.eventId !== eventId), registration], uid);
    await this.refreshEvent(eventId);
    return registration;
  }

  /** Cancel the signed-in user's registration. */
  async cancelRegistration(eventId: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/events/${seg(eventId)}/register`));
    this.registrations.update(current => current.filter(r => r.eventId !== eventId), uid);
    await this.refreshEvent(eventId);
  }

  /** Counts, ticket code and status label are the server's; the action already succeeded, so a failed re-read is not an error. */
  private async refreshEvent(eventId: string): Promise<void> {
    try {
      await this.getEvent(eventId);
    } catch {
      // The cached copy stays until the next read.
    }
  }

  /** The signed-in user's registration for an event, from what has been loaded. */
  getUserRegistration(eventId: string): EventRegistration | null {
    return this.registrations.value().find(r => r.eventId === eventId && r.status !== 'cancelled') ?? null;
  }

  /** Check if the signed-in user is registered (confirmed or waitlisted) */
  isRegistered(eventId: string): boolean {
    return this.getUserRegistration(eventId) !== null;
  }

  /** Registrations for an event the signed-in user manages. */
  async getEventRegistrations(eventId: string): Promise<EventRegistration[]> {
    const rows = await firstValueFrom(this.api.get<RegistrationDto[]>(`/events/${seg(eventId)}/registrations`));
    return rows.map(toRegistration);
  }

  /** Check an attendee in. `attendeeId` names the attendee, never the caller; the server reads the caller from the token. */
  async checkIn(eventId: string, attendeeId: string): Promise<EventRegistration> {
    return toRegistration(await firstValueFrom(this.api.post<RegistrationDto>(`/events/${seg(eventId)}/check-in`, { userId: attendeeId })));
  }

  /** Create an event; `clubId` names a club the caller runs (required of a student). */
  async createEvent(eventData: EventInput): Promise<Event> {
    const uid = this.uid();
    const event = toEvent(await firstValueFrom(this.api.post<EventDto>('/events', toBody(eventData))));
    this.remember([event], uid);
    return event;
  }

  /** Update an event. Its club is fixed once it exists. */
  async updateEvent(id: string, updates: Partial<Omit<EventInput, 'clubId'>>): Promise<Event> {
    const uid = this.uid();
    const event = toEvent(await firstValueFrom(this.api.patch<EventDto>(`/events/${seg(id)}`, toBody(updates))));
    this.remember([event], uid);
    return event;
  }

  /** Delete event */
  async deleteEvent(id: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/events/${seg(id)}`));
    this.cache.update(current => current.filter(e => e.id !== id), uid);
    this.registrations.update(current => current.filter(r => r.eventId !== id), uid);
  }

  /** Get category label */
  static getCategoryLabel(category: EventCategory): string {
    const labels: Record<EventCategory, string> = {
      academic: 'Academic',
      social: 'Social',
      sports: 'Sports',
      cultural: 'Cultural',
      career: 'Career',
      workshop: 'Workshop',
      other: 'Other',
    };
    return labels[category];
  }

  /** Get category color */
  static getCategoryColor(category: EventCategory): string {
    const colors: Record<EventCategory, string> = {
      academic: '#3b82f6',   // blue
      social: '#ec4899',     // pink
      sports: '#22c55e',     // green
      cultural: '#f97316',   // orange
      career: '#8b5cf6',     // purple
      workshop: '#06b6d4',   // cyan
      other: '#6b7280',      // gray
    };
    return colors[category];
  }

  /** Get status label */
  static getStatusLabel(status: EventStatus): string {
    const labels: Record<EventStatus, string> = {
      draft: 'Draft',
      published: 'Published',
      cancelled: 'Cancelled',
      completed: 'Completed',
    };
    return labels[status];
  }
}