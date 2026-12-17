import { Injectable, computed, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Announcement, AnnouncementType, AnnouncementFilters, PaginatedResponse } from '../models';
import { ApiClient } from '../api/api-client.service';
import { toAnnouncement, toPaginated } from '../api/mappers';
import type { AnnouncementDto, PaginatedDto } from '../api/dto';
import { AuthService } from './auth.service';
import { UserScoped, isNotFound, iso, seg, upsertById } from './service-support';

/** The largest page the server serves; club announcements are not paged in the UI. */
const ALL = 100;

/**
 * What may be sent to create an announcement. The server sets the author; `clubId` belongs to a `club`
 * announcement and `eventId` to an `event` one, and must be a real id when present.
 */
export type AnnouncementInput = Pick<Announcement, 'title' | 'content' | 'type' | 'priority' | 'isPinned' | 'publishAt'> &
  Partial<Pick<Announcement, 'expireAt' | 'clubId' | 'eventId' | 'attachments'>>;

/** What may change after publishing: the type, club and event are fixed at creation. */
export type AnnouncementUpdate = Partial<Pick<Announcement, 'title' | 'content' | 'priority' | 'isPinned' | 'publishAt' | 'expireAt' | 'attachments'>>;

/**
 * Dates become ISO strings. On update, an `expireAt` key holding no date clears the expiry, which is `null`
 * on the wire; on create the server accepts no null there, so an empty one is simply left out.
 */
function toBody(data: AnnouncementInput | AnnouncementUpdate, clearable: boolean): Record<string, unknown> {
  const { publishAt, expireAt, ...rest } = data;
  return {
    ...rest,
    ...(publishAt && { publishAt: iso(publishAt) }),
    ...(expireAt ? { expireAt: iso(expireAt) } : clearable && 'expireAt' in data && { expireAt: null }),
  };
}

@Injectable({ providedIn: 'root' })
export class AnnouncementService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);

  /** Announcements seen so far. Authors see their own unpublished ones, so this cache is per user. */
  private readonly cache = new UserScoped<Announcement[]>(this.auth, []);

  readonly announcements = this.cache.value;

  readonly pinnedAnnouncements = computed(() =>
    this.announcements()
      .filter(a => a.isPinned && new Date(a.publishAt) <= new Date() && (!a.expireAt || new Date(a.expireAt) >= new Date()))
      .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
  );

  readonly recentAnnouncements = computed(() =>
    this.announcements()
      .filter(a => new Date(a.publishAt) <= new Date() && (!a.expireAt || new Date(a.expireAt) >= new Date()))
      .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
  );

  private uid(): string | null {
    return this.auth.currentUser()?.id ?? null;
  }

  private remember(items: Announcement[], uid: string | null): void {
    this.cache.update(current => upsertById(current, items), uid);
  }

  async getAnnouncements(filters: AnnouncementFilters = {}): Promise<PaginatedResponse<Announcement>> {
    const uid = this.uid();
    const res = toPaginated(await firstValueFrom(this.api.get<PaginatedDto<AnnouncementDto>>('/announcements', { ...filters })), toAnnouncement);
    this.remember(res.data, uid);
    return res;
  }

  /** `null` means the server has no such announcement; every other failure rejects. */
  async getAnnouncement(id: string): Promise<Announcement | null> {
    const uid = this.uid();
    try {
      const item = toAnnouncement(await firstValueFrom(this.api.get<AnnouncementDto>(`/announcements/${seg(id)}`)));
      this.remember([item], uid);
      return item;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async getClubAnnouncements(clubId: string): Promise<Announcement[]> {
    const uid = this.uid();
    const res = await firstValueFrom(this.api.get<PaginatedDto<AnnouncementDto>>(`/clubs/${seg(clubId)}/announcements`, { limit: ALL }));
    const items = res.data.map(toAnnouncement);
    this.remember(items, uid);
    return items;
  }

  async createAnnouncement(input: AnnouncementInput): Promise<Announcement> {
    const uid = this.uid();
    const item = toAnnouncement(await firstValueFrom(this.api.post<AnnouncementDto>('/announcements', toBody(input, false))));
    this.remember([item], uid);
    return item;
  }

  async updateAnnouncement(id: string, updates: AnnouncementUpdate): Promise<Announcement> {
    const uid = this.uid();
    const item = toAnnouncement(await firstValueFrom(this.api.patch<AnnouncementDto>(`/announcements/${seg(id)}`, toBody(updates, true))));
    this.remember([item], uid);
    return item;
  }

  async deleteAnnouncement(id: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/announcements/${seg(id)}`));
    this.cache.update(current => current.filter(a => a.id !== id), uid);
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