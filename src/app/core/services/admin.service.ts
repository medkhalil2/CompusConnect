import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '../api/api-client.service';
import { toAnnouncement, toAuditLog, toClub, toPaginated, toUser } from '../api/mappers';
import type { AdminStatsDto, AnnouncementDto, AuditLogDto, ClubDto, PaginatedDto, UserDto } from '../api/dto';
import { Announcement, AuditLog, Club, PaginatedResponse, User } from '../models';
import { seg } from './service-support';

export type StoredRole = Exclude<User['role'], 'club_admin'>;

export interface BroadcastInput {
  title: string;
  content: string;
  type: 'global' | 'emergency';
}

/**
 * The admin console's server calls. Every route is `requireRole('admin')` on the server; nothing is cached
 * here because an admin screen must show the database as it is now, not as it was last visit.
 */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = inject(ApiClient);

  getStats(): Promise<AdminStatsDto> {
    return firstValueFrom(this.api.get<AdminStatsDto>('/admin/stats'));
  }

  async getPendingClubs(page = 1, limit = 10): Promise<PaginatedResponse<Club>> {
    return toPaginated(await firstValueFrom(this.api.get<PaginatedDto<ClubDto>>('/admin/clubs/pending', { page, limit })), toClub);
  }

  /** Rejection needs a reason (the server refuses without one) and is not terminal: the creator may resubmit. */
  async decideClub(id: string, status: 'approved' | 'rejected', reason?: string): Promise<Club> {
    return toClub(await firstValueFrom(this.api.patch<ClubDto>(`/admin/clubs/${seg(id)}/approval`, { status, reason })));
  }

  async getAudit(page = 1, limit = 8): Promise<PaginatedResponse<AuditLog>> {
    return toPaginated(await firstValueFrom(this.api.get<PaginatedDto<AuditLogDto>>('/admin/audit', { page, limit })), toAuditLog);
  }

  async getUsers(page = 1, limit = 10): Promise<PaginatedResponse<User>> {
    return toPaginated(await firstValueFrom(this.api.get<PaginatedDto<UserDto>>('/admin/users', { page, limit })), toUser);
  }

  /** Rejected with 409 `LAST_ADMIN` when it would leave the platform with no admin. */
  async setUserRole(id: string, role: StoredRole): Promise<User> {
    return toUser(await firstValueFrom(this.api.patch<UserDto>(`/admin/users/${seg(id)}/role`, { role })));
  }

  /** Creates the announcement and fans out in-app notifications. There is no SMS, push or email channel. */
  async broadcast(input: BroadcastInput): Promise<Announcement> {
    return toAnnouncement(await firstValueFrom(this.api.post<AnnouncementDto>('/admin/broadcast', input)));
  }

  exportCsv(kind: 'users' | 'events'): Promise<Blob> {
    return firstValueFrom(this.api.getBlob(`/admin/export/${kind}.csv`));
  }
}
