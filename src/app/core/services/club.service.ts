import { Injectable, signal, computed } from '@angular/core';
import { Club, ClubMembership, ClubFilters, PaginatedResponse } from '../models';
import { MOCK_CLUBS, MOCK_MEMBERSHIPS, MOCK_CURRENT_USER, simulateApiCall, paginate } from './mock-data';

@Injectable({ providedIn: 'root' })
export class ClubService {
  private _clubs = signal<Club[]>(MOCK_CLUBS);
  private _memberships = signal<ClubMembership[]>(MOCK_MEMBERSHIPS);

  readonly clubs = computed(() => this._clubs());
  
  readonly publicClubs = computed(() => 
    this._clubs().filter(c => c.isPublic)
  );
  
  readonly myMemberships = computed(() => 
    this._memberships()
      .filter(m => m.userId === MOCK_CURRENT_USER.id && m.status === 'active')
      .map(m => this._clubs().find(c => c.id === m.clubId))
      .filter((c): c is Club => !!c)
  );
  
  readonly myPendingMemberships = computed(() => 
    this._memberships()
      .filter(m => m.userId === MOCK_CURRENT_USER.id && m.status === 'pending')
      .map(m => this._clubs().find(c => c.id === m.clubId))
      .filter((c): c is Club => !!c)
  );

  async getClubs(filters: ClubFilters = {}): Promise<PaginatedResponse<Club>> {
    await simulateApiCall(void 0);
    
    let filtered = this._clubs();
    
    if (filters.search) {
      const s = filters.search.toLowerCase();
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(s) || 
        c.description.toLowerCase().includes(s) ||
        c.tags.some(t => t.toLowerCase().includes(s))
      );
    }
    if (filters.category) filtered = filtered.filter(c => c.category === filters.category);
    if (filters.isPublic !== undefined) filtered = filtered.filter(c => c.isPublic === filters.isPublic);

    if (filters.sortBy) {
      const dir = filters.sortOrder === 'desc' ? -1 : 1;
      // Copy before sorting: `filtered` may still be the signal's own array.
      filtered = [...filtered].sort((a, b) => {
        switch (filters.sortBy) {
          case 'members':
            return (a.memberCount - b.memberCount) * dir;
          case 'name':
            return a.name.localeCompare(b.name) * dir;
          case 'createdAt':
            return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
          default:
            return 0;
        }
      });
    }

    return paginate(filtered, filters.page || 1, filters.limit || 12);
  }

  async getClub(id: string): Promise<Club | null> {
    await simulateApiCall(void 0);
    return this._clubs().find(c => c.id === id || c.code === id) ?? this._clubs()[0] ?? null;
  }

  async getMyClubs(userId: string): Promise<Club[]> {
    await simulateApiCall(void 0);
    const memberships = this._memberships()
      .filter(m => m.userId === userId && m.status === 'active');
    return memberships.map(m => this._clubs().find(c => c.id === m.clubId)).filter((c): c is Club => !!c);
  }

  async getClubMembers(clubId: string): Promise<ClubMembership[]> {
    await simulateApiCall(void 0);
    return this._memberships().filter(m => m.clubId === clubId && m.status === 'active');
  }

  async getPendingMembers(clubId: string): Promise<ClubMembership[]> {
    await simulateApiCall(void 0);
    return this._memberships().filter(m => m.clubId === clubId && m.status === 'pending');
  }

  async joinClub(clubId: string, userId: string): Promise<ClubMembership> {
    await simulateApiCall(void 0);
    
    const club = this._clubs().find(c => c.id === clubId);
    if (!club) throw new Error('Club not found');
    
    const existing = this._memberships().find(m => m.clubId === clubId && m.userId === userId);
    if (existing) throw new Error('Already a member or request pending');
    
    const status = club.requiresApproval ? 'pending' : 'active';
    const membership: ClubMembership = {
      id: 'mem-' + Date.now(),
      clubId,
      userId,
      role: 'member',
      status,
      joinedAt: new Date(),
    };
    
    this._memberships.update(m => [...m, membership]);
    
    if (status === 'active') {
      this._clubs.update(clubs => clubs.map(c => 
        c.id === clubId ? { ...c, memberCount: c.memberCount + 1 } : c
      ));
    }
    
    return membership;
  }

  async leaveClub(clubId: string, userId: string): Promise<void> {
    await simulateApiCall(void 0);
    
    const membership = this._memberships().find(m => m.clubId === clubId && m.userId === userId);
    if (!membership) throw new Error('Not a member of this club');
    
    this._memberships.update(m => m.filter(mem => mem.id !== membership.id));
    
    if (membership.status === 'active') {
      this._clubs.update(clubs => clubs.map(c => 
        c.id === clubId ? { ...c, memberCount: Math.max(0, c.memberCount - 1) } : c
      ));
    }
  }

  async approveMember(clubId: string, membershipId: string): Promise<void> {
    await simulateApiCall(void 0);

    const membership = this._memberships().find(m => m.id === membershipId);
    if (!membership) throw new Error('Membership request not found');
    // Approving twice must not inflate the member count.
    if (membership.status === 'active') return;

    this._memberships.update(m => m.map(mem =>
      mem.id === membershipId ? { ...mem, status: 'active' } : mem
    ));

    this._clubs.update(clubs => clubs.map(c =>
      c.id === clubId ? { ...c, memberCount: c.memberCount + 1 } : c
    ));
  }

  async rejectMember(clubId: string, membershipId: string): Promise<void> {
    await simulateApiCall(void 0);

    const membership = this._memberships().find(m => m.id === membershipId);
    if (!membership) throw new Error('Membership request not found');

    this._memberships.update(m => m.filter(mem => mem.id !== membershipId));
  }

  async createClub(clubData: Omit<Club, 'id' | 'memberCount' | 'createdAt' | 'updatedAt'>): Promise<Club> {
    await simulateApiCall(void 0);
    
    const newClub: Club = {
      ...clubData,
      id: 'club-' + Date.now(),
      memberCount: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this._clubs.update(clubs => [...clubs, newClub]);
    
    // Auto-add creator as president
    const membership: ClubMembership = {
      id: 'mem-' + Date.now(),
      clubId: newClub.id,
      userId: clubData.presidentId,
      role: 'president',
      status: 'active',
      joinedAt: new Date(),
    };
    this._memberships.update(m => [...m, membership]);
    
    return newClub;
  }

  async updateClub(id: string, updates: Partial<Club>): Promise<Club> {
    await simulateApiCall(void 0);
    
    let updatedClub: Club | null = null;
    this._clubs.update(clubs => clubs.map(c => {
      if (c.id === id) {
        updatedClub = { ...c, ...updates, updatedAt: new Date() };
        return updatedClub;
      }
      return c;
    }));
    
    if (!updatedClub) throw new Error('Club not found');
    return updatedClub;
  }

  async deleteClub(id: string): Promise<void> {
    await simulateApiCall(void 0);
    this._clubs.update(clubs => clubs.filter(c => c.id !== id));
    this._memberships.update(m => m.filter(mem => mem.clubId !== id));
  }

  getUserMembership(clubId: string, userId: string): ClubMembership | null {
    return this._memberships().find(m => m.clubId === clubId && m.userId === userId) ?? null;
  }

  isMember(clubId: string, userId: string): boolean {
    return this._memberships().some(m => m.clubId === clubId && m.userId === userId && m.status === 'active');
  }

  isPending(clubId: string, userId: string): boolean {
    return this._memberships().some(m => m.clubId === clubId && m.userId === userId && m.status === 'pending');
  }

  getMemberRole(clubId: string, userId: string): ClubMembership['role'] | null {
    const mem = this.getUserMembership(clubId, userId);
    return mem?.role ?? null;
  }

  canManageClub(clubId: string, userId: string): boolean {
    // The club's president always manages it, even without a membership row.
    const club = this._clubs().find(c => c.id === clubId);
    if (club?.presidentId === userId) return true;

    const role = this.getMemberRole(clubId, userId);
    return role === 'president' || role === 'officer';
  }

  getClubMembersSync(clubId: string): ClubMembership[] {
    return this._memberships().filter(m => m.clubId === clubId && m.status === 'active');
  }

  getPendingMembersSync(clubId: string): ClubMembership[] {
    return this._memberships().filter(m => m.clubId === clubId && m.status === 'pending');
  }
}