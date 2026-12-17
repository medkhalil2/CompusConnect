import { Injectable, computed, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Club, ClubMembership, ClubFilters, PaginatedResponse } from '../models';
import { ApiClient } from '../api/api-client.service';
import { toClub, toMembership, toPaginated } from '../api/mappers';
import type { ClubDto, MembershipDto, PaginatedDto } from '../api/dto';
import { AuthService } from './auth.service';
import { UserScoped, isNotFound, seg, upsertById } from './service-support';

@Injectable({ providedIn: 'root' })
export class ClubService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);

  /** Clubs seen so far. `isJoined` and `myRole` are per viewer, so this cache is per user. */
  private readonly cache = new UserScoped<Club[]>(this.auth, []);
  /** Clubs the signed-in user is an active member of, from `GET /me/clubs`. */
  private readonly mine = new UserScoped<Club[]>(this.auth, []);
  /** Memberships the signed-in user created this session. The server has no "my pending requests" endpoint. */
  private readonly joins = new UserScoped<ClubMembership[]>(this.auth, []);

  readonly clubs = this.cache.value;

  readonly publicClubs = computed(() =>
    this.clubs().filter(c => c.isPublic)
  );

  readonly myMemberships = this.mine.value;

  /** Clubs with a join request awaiting approval, as far as this session knows. */
  readonly myPendingMemberships = computed(() => {
    const clubs = this.clubs();
    return this.joins.value()
      .filter(m => m.status === 'pending')
      .map(m => clubs.find(c => c.id === m.clubId))
      .filter((c): c is Club => !!c);
  });

  private uid(): string | null {
    return this.auth.currentUser()?.id ?? null;
  }

  private remember(clubs: Club[], uid: string | null): void {
    this.cache.update(current => upsertById(current, clubs), uid);
  }

  async getClubs(filters: ClubFilters = {}): Promise<PaginatedResponse<Club>> {
    const uid = this.uid();
    // The server filters by search and category and pages; it has no sort or visibility parameter.
    const { search, category, page, limit } = filters;
    const res = toPaginated(await firstValueFrom(this.api.get<PaginatedDto<ClubDto>>('/clubs', { search, category, page, limit })), toClub);
    this.remember(res.data, uid);

    const sortBy = filters.sortBy;
    if (!sortBy) return res;
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    const data = [...res.data].sort((a, b) => {
      switch (sortBy) {
        case 'members':
          return (a.memberCount - b.memberCount) * dir;
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'createdAt':
          return (a.createdAt.getTime() - b.createdAt.getTime()) * dir;
      }
    });
    return { ...res, data };
  }

  /** `null` means the server has no such club; every other failure rejects. */
  async getClub(id: string): Promise<Club | null> {
    const uid = this.uid();
    try {
      const club = toClub(await firstValueFrom(this.api.get<ClubDto>(`/clubs/${seg(id)}`)));
      this.remember([club], uid);
      return club;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  /** Clubs the signed-in user is an active member of. */
  async getMyClubs(): Promise<Club[]> {
    const uid = this.uid();
    const clubs = (await firstValueFrom(this.api.get<ClubDto[]>('/me/clubs'))).map(toClub);
    this.mine.set(clubs, uid);
    this.remember(clubs, uid);
    return clubs;
  }

  async getClubMembers(clubId: string): Promise<ClubMembership[]> {
    const rows = await firstValueFrom(this.api.get<MembershipDto[]>(`/clubs/${seg(clubId)}/members`));
    return rows.map(toMembership);
  }

  async getPendingMembers(clubId: string): Promise<ClubMembership[]> {
    const rows = await firstValueFrom(this.api.get<MembershipDto[]>(`/clubs/${seg(clubId)}/members/pending`));
    return rows.map(toMembership);
  }

  /**
   * Join as the signed-in user. A club that requires approval answers with a `pending` membership that does
   * not count toward `memberCount`; the caller must read `status` rather than assume success means joined.
   */
  async joinClub(clubId: string): Promise<ClubMembership> {
    const uid = this.uid();
    const membership = toMembership(await firstValueFrom(this.api.post<MembershipDto>(`/clubs/${seg(clubId)}/join`)));
    this.joins.update(current => [...current.filter(m => m.clubId !== clubId), membership], uid);
    await this.refreshClub(clubId);
    if (membership.status === 'active') await this.refreshMine();
    return membership;
  }

  /** Leave, or withdraw a pending request, as the signed-in user. */
  async leaveClub(clubId: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/clubs/${seg(clubId)}/join`));
    this.joins.update(current => current.filter(m => m.clubId !== clubId), uid);
    this.mine.update(current => current.filter(c => c.id !== clubId), uid);
    await this.refreshClub(clubId);
  }

  async approveMember(clubId: string, membershipId: string): Promise<void> {
    await this.decide(clubId, membershipId, 'active');
  }

  async rejectMember(clubId: string, membershipId: string): Promise<void> {
    await this.decide(clubId, membershipId, 'rejected');
  }

  private async decide(clubId: string, membershipId: string, status: 'active' | 'rejected'): Promise<void> {
    await firstValueFrom(this.api.patch<MembershipDto>(`/clubs/${seg(clubId)}/members/${seg(membershipId)}`, { status }));
    await this.refreshClub(clubId);
  }

  /** The member count and `isJoined` are the server's; the action already succeeded, so a failed re-read is not an error. */
  private async refreshClub(clubId: string): Promise<void> {
    try {
      await this.getClub(clubId);
    } catch {
      // The cached copy stays until the next read.
    }
  }

  private async refreshMine(): Promise<void> {
    try {
      await this.getMyClubs();
    } catch {
      // The list refreshes on the next load.
    }
  }

  async createClub(clubData: Omit<Club, 'id' | 'memberCount' | 'createdAt' | 'updatedAt'>): Promise<Club> {
    const uid = this.uid();
    const club = toClub(await firstValueFrom(this.api.post<ClubDto>('/clubs', clubData)));
    this.remember([club], uid);
    return club;
  }

  async updateClub(id: string, updates: Partial<Club>): Promise<Club> {
    const uid = this.uid();
    const club = toClub(await firstValueFrom(this.api.patch<ClubDto>(`/clubs/${seg(id)}`, updates)));
    this.remember([club], uid);
    return club;
  }

  async deleteClub(id: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/clubs/${seg(id)}`));
    this.cache.update(current => current.filter(c => c.id !== id), uid);
    this.mine.update(current => current.filter(c => c.id !== id), uid);
    this.joins.update(current => current.filter(m => m.clubId !== id), uid);
  }

  /** Whether the signed-in user is an active member, from what has been loaded. */
  isMember(clubId: string): boolean {
    return this.mine.value().some(c => c.id === clubId);
  }

  /** Whether the signed-in user has a join request awaiting approval, as far as this session knows. */
  isPending(clubId: string): boolean {
    return this.joins.value().some(m => m.clubId === clubId && m.status === 'pending');
  }
}
