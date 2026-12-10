import { Injectable, signal, computed } from '@angular/core';
import { Announcement, AnnouncementType, AnnouncementFilters, PaginatedResponse } from '../models';
import { MOCK_ANNOUNCEMENTS, simulateApiCall, paginate } from './mock-data';

@Injectable({ providedIn: 'root' })
export class AnnouncementService {
  private _announcements = signal<Announcement[]>(MOCK_ANNOUNCEMENTS);

  readonly announcements = computed(() => this._announcements());
  
  readonly pinnedAnnouncements = computed(() => 
    this._announcements()
      .filter(a => a.isPinned && new Date(a.publishAt) <= new Date() && (!a.expireAt || new Date(a.expireAt) >= new Date()))
      .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
  );
  
  readonly recentAnnouncements = computed(() => 
    this._announcements()
      .filter(a => new Date(a.publishAt) <= new Date() && (!a.expireAt || new Date(a.expireAt) >= new Date()))
      .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
  );

  async getAnnouncements(filters: AnnouncementFilters = {}): Promise<PaginatedResponse<Announcement>> {
    await simulateApiCall(void 0);
    
    let filtered = this._announcements()
      .filter(a => new Date(a.publishAt) <= new Date() && (!a.expireAt || new Date(a.expireAt) >= new Date()));
    
    if (filters.type) filtered = filtered.filter(a => a.type === filters.type);
    if (filters.clubId) filtered = filtered.filter(a => a.clubId === filters.clubId);
    if (filters.isPinned !== undefined) filtered = filtered.filter(a => a.isPinned === filters.isPinned);
    
    filtered.sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime());
    
    return paginate(filtered, filters.page || 1, filters.limit || 10);
  }

  async getAnnouncement(id: string): Promise<Announcement | null> {
    await simulateApiCall(void 0);
    return this._announcements().find(a => a.id === id) ?? null;
  }

  async getClubAnnouncements(clubId: string): Promise<Announcement[]> {
    await simulateApiCall(void 0);
    return this._announcements()
      .filter(a => a.clubId === clubId && new Date(a.publishAt) <= new Date())
      .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime());
  }

  async createAnnouncement(announcementData: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>): Promise<Announcement> {
    await simulateApiCall(void 0);
    
    const newAnnouncement: Announcement = {
      ...announcementData,
      id: 'ann-' + Date.now(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this._announcements.update(anns => [newAnnouncement, ...anns]);
    return newAnnouncement;
  }

  async updateAnnouncement(id: string, updates: Partial<Announcement>): Promise<Announcement> {
    await simulateApiCall(void 0);
    
    let updatedAnn: Announcement | null = null;
    this._announcements.update(anns => anns.map(a => {
      if (a.id === id) {
        updatedAnn = { ...a, ...updates, updatedAt: new Date() };
        return updatedAnn;
      }
      return a;
    }));
    
    if (!updatedAnn) throw new Error('Announcement not found');
    return updatedAnn;
  }

  async deleteAnnouncement(id: string): Promise<void> {
    await simulateApiCall(void 0);
    this._announcements.update(anns => anns.filter(a => a.id !== id));
  }

  static getTypeLabel(type: AnnouncementType): string {
    const labels: Record<AnnouncementType, string> = {
      global: 'Global',
      club: 'Club',
      event: 'Event',
      academic: 'Academic',
      emergency: 'Emergency',
    };
    return labels[type];
  }

  static getTypeColor(type: AnnouncementType): string {
    const colors: Record<AnnouncementType, string> = {
      global: '#3b82f6',    // blue
      club: '#8b5cf6',      // purple
      event: '#f97316',     // orange
      academic: '#22c55e',  // green
      emergency: '#ef4444', // red
    };
    return colors[type];
  }

  static getPriorityColor(priority: Announcement['priority']): string {
    const colors: Record<Announcement['priority'], string> = {
      low: '#6b7280',
      normal: '#3b82f6',
      high: '#f97316',
      urgent: '#ef4444',
    };
    return colors[priority];
  }

  static getPriorityIcon(priority: Announcement['priority']): string {
    const icons: Record<Announcement['priority'], string> = {
      low: 'info',
      normal: 'info',
      high: 'priority_high',
      urgent: 'warning',
    };
    return icons[priority];
  }
}