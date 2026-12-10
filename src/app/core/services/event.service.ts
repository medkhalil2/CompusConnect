import { Injectable, signal, computed } from '@angular/core';
import { Event, EventCategory, EventStatus, EventFilters, EventRegistration, PaginatedResponse } from '../models';
import { MOCK_EVENTS, MOCK_CURRENT_USER, simulateApiCall, paginate } from './mock-data';

@Injectable({ providedIn: 'root' })
export class EventService {
  /** All events (cached) */
  private _events = signal<Event[]>(MOCK_EVENTS);
  
  /** User's registrations */
  private _registrations = signal<EventRegistration[]>([
    { id: 'reg-1', eventId: 'evt-1', userId: 'user-1', status: 'confirmed', registeredAt: new Date('2025-01-22'), checkedInAt: undefined },
    { id: 'reg-2', eventId: 'evt-4', userId: 'user-1', status: 'confirmed', registeredAt: new Date('2025-01-20'), checkedInAt: undefined },
  ]);

  /** Computed: events signal */
  readonly events = computed(() => this._events());
  
  /** Computed: upcoming events */
  readonly upcomingEvents = computed(() => 
    this._events()
      .filter(e => e.status === 'published' && new Date(e.startDate) > new Date())
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
  );
  
  /** Computed: user's registered events */
  readonly myRegistrations = computed(() => 
    this._registrations()
      .filter(r => r.userId === MOCK_CURRENT_USER.id && r.status !== 'cancelled')
      .map(r => this._events().find(e => e.id === r.eventId))
      .filter((e): e is Event => !!e)
  );
  
  /** Computed: events by category */
  readonly eventsByCategory = computed(() => {
    const grouped: Record<EventCategory, Event[]> = {
      academic: [], social: [], sports: [], cultural: [], career: [], workshop: [], other: []
    };
    this._events().forEach(e => {
      if (e.status === 'published') grouped[e.category].push(e);
    });
    return grouped;
  });

  /** Get paginated events with filters */
  async getEvents(filters: EventFilters = {}): Promise<PaginatedResponse<Event>> {
    await simulateApiCall(void 0);
    
    let filtered = this._events().filter(e => e.status === 'published');
    
    if (filters.category) filtered = filtered.filter(e => e.category === filters.category);
    if (filters.search) {
      const s = filters.search.toLowerCase();
      filtered = filtered.filter(e => 
        e.title.toLowerCase().includes(s) || 
        e.description.toLowerCase().includes(s) ||
        e.tags.some(t => t.toLowerCase().includes(s))
      );
    }
    if (filters.clubId) filtered = filtered.filter(e => e.clubId === filters.clubId);
    if (filters.dateFrom) filtered = filtered.filter(e => new Date(e.startDate) >= new Date(filters.dateFrom!));
    if (filters.dateTo) filtered = filtered.filter(e => new Date(e.startDate) <= new Date(filters.dateTo!));
    
    // Sort
    const sortBy = filters.sortBy || 'startDate';
    const sortOrder = filters.sortOrder || 'asc';
    filtered.sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    
    return paginate(filtered, filters.page || 1, filters.limit || 12);
  }

  /** Get single event by ID */
  async getEvent(id: string): Promise<Event | null> {
    await simulateApiCall(void 0);
    return this._events().find(e => e.id === id || e.ticketCode === id) ?? this._events()[0] ?? null;
  }

  /** Get events organized by user */
  async getMyOrganizedEvents(userId: string): Promise<Event[]> {
    await simulateApiCall(void 0);
    return this._events().filter(e => e.organizerId === userId);
  }

  /** Get events for a club */
  async getClubEvents(clubId: string): Promise<Event[]> {
    await simulateApiCall(void 0);
    return this._events().filter(e => e.clubId === clubId && e.status === 'published');
  }

  /** Register for event */
  async registerForEvent(eventId: string, userId: string): Promise<EventRegistration> {
    await simulateApiCall(void 0);
    
    const event = this._events().find(e => e.id === eventId);
    if (!event) throw new Error('Event not found');
    if (event.status !== 'published') throw new Error('Event is not open for registration');
    if (new Date(event.startDate) < new Date()) throw new Error('Event has already started');
    
    // Check existing registration
    const existing = this._registrations().find(r => r.eventId === eventId && r.userId === userId);
    if (existing) throw new Error('Already registered for this event');
    
    // Check capacity
    if (event.maxCapacity && event.currentRegistrations >= event.maxCapacity) {
      if (!event.waitlistEnabled) throw new Error('Event is full');
      // Add to waitlist
      const registration: EventRegistration = {
        id: 'reg-' + Date.now(),
        eventId,
        userId,
        status: 'waitlisted',
        registeredAt: new Date(),
      };
      this._registrations.update(r => [...r, registration]);
      return registration;
    }
    
    // Confirm registration
    const registration: EventRegistration = {
      id: 'reg-' + Date.now(),
      eventId,
      userId,
      status: 'confirmed',
      registeredAt: new Date(),
    };
    
    this._registrations.update(r => [...r, registration]);
    this._events.update(events => 
      events.map(e => e.id === eventId ? { ...e, currentRegistrations: e.currentRegistrations + 1 } : e)
    );
    
    return registration;
  }

  /** Cancel registration */
  async cancelRegistration(eventId: string, userId: string): Promise<void> {
    await simulateApiCall(void 0);
    
    const regIndex = this._registrations().findIndex(r => r.eventId === eventId && r.userId === userId);
    if (regIndex === -1) throw new Error('Registration not found');
    
    const registration = this._registrations()[regIndex];
    if (registration.status === 'confirmed') {
      this._events.update(events => 
        events.map(e => e.id === eventId ? { ...e, currentRegistrations: Math.max(0, e.currentRegistrations - 1) } : e)
      );
      
      // Promote from waitlist if enabled
      const event = this._events().find(e => e.id === eventId);
      if (event?.waitlistEnabled && event.maxCapacity && event.currentRegistrations < event.maxCapacity) {
        const waitlisted = this._registrations()
          .find(r => r.eventId === eventId && r.status === 'waitlisted');
        if (waitlisted) {
          this._registrations.update(r => r.map(reg => 
            reg.id === waitlisted.id ? { ...reg, status: 'confirmed' } : reg
          ));
          this._events.update(events => 
            events.map(e => e.id === eventId ? { ...e, currentRegistrations: e.currentRegistrations + 1 } : e)
          );
        }
      }
    }
    
    this._registrations.update(r => r.filter(reg => reg.id !== registration.id));
  }

  /** Get user's registration for event */
  getUserRegistration(eventId: string, userId: string): EventRegistration | null {
    return this._registrations().find(r => r.eventId === eventId && r.userId === userId) ?? null;
  }

  /** Check if user is registered */
  isRegistered(eventId: string, userId: string): boolean {
    return this._registrations().some(r => r.eventId === eventId && r.userId === userId && r.status !== 'cancelled');
  }

  /** Create event (club admin/organizer) */
  async createEvent(eventData: Omit<Event, 'id' | 'currentRegistrations' | 'createdAt' | 'updatedAt'>): Promise<Event> {
    await simulateApiCall(void 0);
    
    const newEvent: Event = {
      ...eventData,
      id: 'evt-' + Date.now(),
      currentRegistrations: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this._events.update(events => [...events, newEvent]);
    return newEvent;
  }

  /** Update event */
  async updateEvent(id: string, updates: Partial<Event>): Promise<Event> {
    await simulateApiCall(void 0);
    
    let updatedEvent: Event | null = null;
    this._events.update(events => events.map(e => {
      if (e.id === id) {
        updatedEvent = { ...e, ...updates, updatedAt: new Date() };
        return updatedEvent;
      }
      return e;
    }));
    
    if (!updatedEvent) throw new Error('Event not found');
    return updatedEvent;
  }

  /** Delete event */
  async deleteEvent(id: string): Promise<void> {
    await simulateApiCall(void 0);
    this._events.update(events => events.filter(e => e.id !== id));
    this._registrations.update(regs => regs.filter(r => r.eventId !== id));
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