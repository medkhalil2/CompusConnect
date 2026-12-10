import { TestBed } from '@angular/core/testing';
import { EventService } from './event.service';
import { Event, EventCategory, EventStatus, EventRegistration } from '../models';
import { MOCK_EVENTS, simulateApiCall, paginate } from './mock-data';

describe('EventService', () => {
  let service: EventService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EventService],
    });
    service = TestBed.inject(EventService);
  });

  describe('getEvents', () => {
    it('should return paginated events', async () => {
      const result = await service.getEvents({ page: 1, limit: 10 });
      
      expect(result).toBeTruthy();
      expect(result.data).toBeInstanceOf(Array);
      expect(result.total).toBe(MOCK_EVENTS.length);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(Math.ceil(MOCK_EVENTS.length / 10));
    });

    it('should filter events by category', async () => {
      const result = await service.getEvents({ category: 'workshop' });
      
      expect(result.data.every(e => e.category === 'workshop')).toBe(true);
    });

    it('should filter events by status', async () => {
      const result = await service.getEvents({ status: 'published' });
      
      expect(result.data.every(e => e.status === 'published')).toBe(true);
    });

    it('should filter events by club', async () => {
      const clubId = MOCK_EVENTS[0].clubId;
      const result = await service.getEvents({ clubId });
      
      expect(result.data.every(e => e.clubId === clubId)).toBe(true);
    });

    it('should search events by query', async () => {
      const result = await service.getEvents({ search: 'hack' });
      
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.data.some(e => 
        e.title.toLowerCase().includes('hack') ||
        e.description.toLowerCase().includes('hack')
      )).toBe(true);
    });

    it('should sort events by date', async () => {
      const result = await service.getEvents({ sortBy: 'date', sortOrder: 'asc' });
      
      for (let i = 1; i < result.data.length; i++) {
        expect(new Date(result.data[i - 1].startDate).getTime())
          .toBeLessThanOrEqual(new Date(result.data[i].startDate).getTime());
      }
    });

    it('should paginate correctly', async () => {
      const page1 = await service.getEvents({ page: 1, limit: 2 });
      const page2 = await service.getEvents({ page: 2, limit: 2 });
      
      expect(page1.data.length).toBeLessThanOrEqual(2);
      expect(page2.data.length).toBeLessThanOrEqual(2);
    });
  });

  describe('getEvent', () => {
    it('should return event by id', async () => {
      const eventId = MOCK_EVENTS[0].id;
      const event = await service.getEvent(eventId);
      
      expect(event).toBeTruthy();
      expect(event?.id).toBe(eventId);
    });

    it('should return event by ticketCode', async () => {
      const ticketCode = MOCK_EVENTS[0].ticketCode;
      const event = await service.getEvent(ticketCode!);
      
      expect(event).toBeTruthy();
      expect(event?.ticketCode).toBe(ticketCode);
    });

    it('should return first event for non-existent id (fallback behavior)', async () => {
      const event = await service.getEvent('non-existent-id');
      expect(event).toBeTruthy();
      expect(event?.id).toBe(MOCK_EVENTS[0].id);
    });
  });

  describe('createEvent', () => {
    it('should create new event', async () => {
      const newEvent: Omit<Event, 'id' | 'currentRegistrations' | 'createdAt' | 'updatedAt'> = {
        title: 'New Event',
        description: 'Description',
        category: 'workshop' as EventCategory,
        status: 'draft' as EventStatus,
        startDate: new Date(Date.now() + 86400000).toISOString(),
        endDate: new Date(Date.now() + 172800000).toISOString(),
        location: 'Room 101',
        maxCapacity: 50,
        clubId: 'club-1',
        organizerId: 'user-1',
        tags: ['tag1'],
        imageUrl: '',
        isPublic: true,
        requiresApproval: false,
      };

      const created = await service.createEvent(newEvent);
      
      expect(created).toBeTruthy();
      expect(created.id).toBeTruthy();
      expect(created.title).toBe(newEvent.title);
      expect(created.status).toBe('draft');
      expect(created.currentRegistrations).toBe(0);
    });
  });

  describe('updateEvent', () => {
    it('should update existing event', async () => {
      const eventId = MOCK_EVENTS[0].id;
      const updates = { title: 'Updated Title', maxCapacity: 100 };
      
      const updated = await service.updateEvent(eventId, updates);
      
      expect(updated).toBeTruthy();
      expect(updated?.title).toBe('Updated Title');
      expect(updated?.maxCapacity).toBe(100);
    });

    it('should throw for non-existent id', async () => {
      await expect(service.updateEvent('non-existent', { title: 'Test' })).rejects.toThrow('Event not found');
    });
  });

  describe('deleteEvent', () => {
    it('should delete event', async () => {
      const eventId = MOCK_EVENTS[0].id;
      await expect(service.deleteEvent(eventId)).resolves.toBeUndefined();
    });
  });

  describe('registerForEvent', () => {
    it('should register user for event with available capacity', async () => {
      // Find a future published event
      const futureEvent = MOCK_EVENTS.find(e => 
        e.status === 'published' && 
        new Date(e.startDate) > new Date() &&
        e.currentRegistrations < e.maxCapacity
      );
      expect(futureEvent).toBeTruthy();
      
      const registration = await service.registerForEvent(futureEvent!.id, 'new-user-id');
      
      expect(registration).toBeTruthy();
      expect(registration.eventId).toBe(futureEvent!.id);
      expect(registration.userId).toBe('new-user-id');
      expect(registration.status).toBe('confirmed');
    });
  });

  describe('cancelRegistration', () => {
    it('should cancel registration', async () => {
      const futureEvent = MOCK_EVENTS.find(e => 
        e.status === 'published' && 
        new Date(e.startDate) > new Date()
      );
      expect(futureEvent).toBeTruthy();
      
      // Register first
      await service.registerForEvent(futureEvent!.id, 'cancel-user');
      
      // Then cancel
      await expect(service.cancelRegistration(futureEvent!.id, 'cancel-user')).resolves.toBeUndefined();
    });

    it('should throw for non-existent registration', async () => {
      await expect(service.cancelRegistration('event-1', 'non-existent-user')).rejects.toThrow('Registration not found');
    });
  });

  describe('getUserRegistration', () => {
    it('should return null for non-existent event', () => {
      const registration = service.getUserRegistration('non-existent', 'user-1');
      expect(registration).toBeNull();
    });
  });

  describe('isRegistered', () => {
    it('should return false for non-registered user', () => {
      expect(service.isRegistered('non-existent', 'user-1')).toBe(false);
    });
  });

  describe('getMyOrganizedEvents', () => {
    it('should return organized events', async () => {
      const events = await service.getMyOrganizedEvents('user-2');
      expect(events).toBeInstanceOf(Array);
    });
  });

  describe('getClubEvents', () => {
    it('should return club events', async () => {
      const clubId = MOCK_EVENTS[0].clubId;
      const events = await service.getClubEvents(clubId);
      expect(events).toBeInstanceOf(Array);
      expect(events.every(e => e.clubId === clubId)).toBe(true);
    });
  });

  describe('upcomingEvents computed', () => {
    it('should return upcoming published events', () => {
      const upcoming = service.upcomingEvents();
      expect(upcoming.every(e => e.status === 'published' && new Date(e.startDate) > new Date())).toBe(true);
    });
  });

  describe('eventsByCategory computed', () => {
    it('should group events by category', () => {
      const byCategory = service.eventsByCategory();
      expect(byCategory).toBeTruthy();
      expect(typeof byCategory).toBe('object');
    });
  });
});