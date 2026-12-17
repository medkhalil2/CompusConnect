import { Injectable, computed, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Club, ClubMember, ClubMembership, ClubFilters, PaginatedResponse } from '../models';
import { ApiClient } from '../api/api-client.service';
import { toClub, toClubMember, toMembership, toPaginated } from '../api/mappers';
import type { ClubDto, ClubMemberDto, MembershipDto, PaginatedDto } from '../api/dto';
import { AuthService } from './auth.service';
import { UserScoped, isNotFound, seg, upsertById } from './service-support';

/** What the club form may send. The server sets the president, the member count and the approval state. */
export type ClubInput = Pick<Club, 'name' | 'description' | 'category'> &
  Partial<Pick<Club,
    'shortDescription' | 'logoUrl' | 'coverImageUrl' | 'tags' | 'isPublic' | 'requiresApproval' | 'code' | 'badge'
    | 'foundedYear' | 'facultySponsor' | 'meetingTime' | 'location' | 'socialLinks'>>;

/** A cached club as the viewer's membership now stands, per the server; `null` once it is gone. */
function withMembership(club: Club, membership: ClubMembership | null): Club {
  const { myRole: _role, myMembershipStatus: _status, ...rest } = club;
  if (!membership) return { ...rest, isJoined: false };
  const active = membership.status === 'active';
  return { ...rest, isJoined: active, myMembershipStatus: membership.status, ...(active && { myRole: membership.role }) };
}

@Injectable({ providedIn: 'root' })
export class ClubService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);

  /** Clubs seen so far. `isJoined`, `myRole` and `myMembershipStatus` are per viewer, so this cache is per user. */
  private readonly cache = new UserScoped<Club[]>(this.auth, []);
  /** Clubs the signed-in user is an active member of, from `GET /me/clubs`. */
  private readonly mine = new UserScoped<Club[]>(this.auth, []);

  readonly clubs = this.cache.value;

  readonly publicClubs = computed(() =>
    this.clubs().filter(c => c.isPublic)
  );

  readonly myMemberships = this.mine.value;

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

  /** Active members, with names. Members and admins may read it. */
  async getClubMembers(clubId: string): Promise<ClubMember[]> {
    const rows = await firstValueFrom(this.api.get<ClubMemberDto[]>(`/clubs/${seg(clubId)}/members`));
    return rows.map(toClubMember);
  }

  /** Requests awaiting a decision, with names. Officers, presidents and admins may read it. */
  async getPendingMembers(clubId: string): Promise<ClubMember[]> {
    const rows = await firstValueFrom(this.api.get<ClubMemberDto[]>(`/clubs/${seg(clubId)}/members/pending`));
    return rows.map(toClubMember);
  }

  /**
   * Join as the signed-in user. A club that requires approval answers with a `pending` membership that does
   * not count toward `memberCount`; the caller must read `status` rather than assume success means joined.
   */
  async joinClub(clubId: string): Promise<ClubMembership> {
    const uid = this.uid();
    const membership = toMembership(await firstValueFrom(this.api.post<MembershipDto>(`/clubs/${seg(clubId)}/join`)));
    // The answer is the server's word on this viewer's membership; the re-read then brings the counts.
    this.cache.update(current => current.map(c => (c.id === clubId ? withMembership(c, membership) : c)), uid);
    await this.refreshClub(clubId);
    if (membership.status === 'active') await this.refreshMine();
    return membership;
  }

  /** Leave, or withdraw a pending or declined request, as the signed-in user. */
  async leaveClub(clubId: string): Promise<void> {
    const uid = this.uid();
    await firstValueFrom(this.api.del<void>(`/clubs/${seg(clubId)}/join`));
    this.cache.update(current => current.map(c => (c.id === clubId ? withMembership(c, null) : c)), uid);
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

  /** A club created by anyone but an admin starts `pending`, visible only to its creator and admins. */
  async createClub(input: ClubInput): Promise<Club> {
    const uid = this.uid();
    const club = toClub(await firstValueFrom(this.api.post<ClubDto>('/clubs', input)));
    this.remember([club], uid);
    return club;
  }

  /** Editing a rejected club resubmits it: the server returns it to `pending`. */
  async updateClub(id: string, updates: Partial<ClubInput>): Promise<Club> {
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
  }

  /** Whether the signed-in user is an active member, from what has been loaded. */
  isMember(clubId: string): boolean {
    return this.mine.value().some(c => c.id === clubId);
  }

  /** Whether the signed-in user's request to join awaits approval, as the server last reported it. */
  isPending(clubId: string): boolean {
    return this.clubs().some(c => c.id === clubId && c.myMembershipStatus === 'pending');
  }
}
