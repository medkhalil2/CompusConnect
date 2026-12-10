import { TestBed } from '@angular/core/testing';
import { ClubService } from './club.service';
import { Club, ClubMembership, ClubRole } from '../models';
import { MOCK_CLUBS, MOCK_MEMBERSHIPS, MOCK_CURRENT_USER, simulateApiCall, paginate } from './mock-data';

describe('ClubService', () => {
  let service: ClubService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ClubService],
    });
    service = TestBed.inject(ClubService);
  });

  describe('getClubs', () => {
    it('should return paginated clubs', async () => {
      const result = await service.getClubs({ page: 1, limit: 10 });
      
      expect(result).toBeTruthy();
      expect(result.data).toBeInstanceOf(Array);
      expect(result.total).toBe(MOCK_CLUBS.length);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
    });

    it('should filter clubs by category', async () => {
      const result = await service.getClubs({ category: 'technology' });
      
      expect(result.data.every(c => c.category === 'technology')).toBe(true);
    });

    it('should filter clubs by type', async () => {
      const result = await service.getClubs({ isPublic: true });
      
      expect(result.data.every(c => c.isPublic === true)).toBe(true);
    });

    it('should search clubs by query', async () => {
      const result = await service.getClubs({ search: 'ai' });
      
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.data.some(c => 
        c.name.toLowerCase().includes('ai') ||
        c.description.toLowerCase().includes('ai')
      )).toBe(true);
    });

    it('should sort clubs by member count', async () => {
      const result = await service.getClubs({ sortBy: 'members', sortOrder: 'desc' });
      
      for (let i = 1; i < result.data.length; i++) {
        expect(result.data[i - 1].memberCount).toBeGreaterThanOrEqual(result.data[i].memberCount);
      }
    });
  });

  describe('getClub', () => {
    it('should return club by id', async () => {
      const clubId = MOCK_CLUBS[0].id;
      const club = await service.getClub(clubId);
      
      expect(club).toBeTruthy();
      expect(club?.id).toBe(clubId);
    });

    it('should return club by code', async () => {
      const clubCode = MOCK_CLUBS[0].code;
      const club = await service.getClub(clubCode!);
      
      expect(club).toBeTruthy();
      expect(club?.code).toBe(clubCode);
    });

    it('should return first club for non-existent id (fallback behavior)', async () => {
      const club = await service.getClub('non-existent-id');
      expect(club).toBeTruthy();
      expect(club?.id).toBe(MOCK_CLUBS[0].id);
    });
  });

  describe('createClub', () => {
    it('should create new club', async () => {
      const newClub: Omit<Club, 'id' | 'memberCount' | 'createdAt' | 'updatedAt'> = {
        name: 'New Club',
        description: 'Description',
        category: 'academic',
        isPublic: true,
        tags: ['tag1'],
        socialLinks: {},
        presidentId: 'user-1',
        requiresApproval: false,
      };

      const created = await service.createClub(newClub);
      
      expect(created).toBeTruthy();
      expect(created.id).toBeTruthy();
      expect(created.name).toBe(newClub.name);
      expect(created.memberCount).toBe(1);
    });
  });

  describe('updateClub', () => {
    it('should update existing club', async () => {
      const clubId = MOCK_CLUBS[0].id;
      const updates = { name: 'Updated Name', description: 'Updated description' };
      
      const updated = await service.updateClub(clubId, updates);
      
      expect(updated).toBeTruthy();
      expect(updated?.name).toBe('Updated Name');
      expect(updated?.description).toBe('Updated description');
    });

    it('should throw for non-existent id', async () => {
      await expect(service.updateClub('non-existent', { name: 'Test' })).rejects.toThrow('Club not found');
    });
  });

  describe('deleteClub', () => {
    it('should delete club', async () => {
      const clubId = MOCK_CLUBS[0].id;
      await expect(service.deleteClub(clubId)).resolves.toBeUndefined();
    });
  });

  describe('joinClub', () => {
    it('should join public club directly', async () => {
      const publicClub = MOCK_CLUBS.find(c => c.isPublic === true && !c.requiresApproval);
      expect(publicClub).toBeTruthy();
      
      const membership = await service.joinClub(publicClub!.id, 'new-user-id');
      
      expect(membership).toBeTruthy();
      expect(membership.clubId).toBe(publicClub!.id);
      expect(membership.userId).toBe('new-user-id');
      expect(membership.role).toBe('member');
      expect(membership.status).toBe('active');
    });

    it('should request membership for private club', async () => {
      const privateClub = MOCK_CLUBS.find(c => c.requiresApproval === true);
      expect(privateClub).toBeTruthy();
      
      const membership = await service.joinClub(privateClub!.id, 'new-user-id-2');
      
      expect(membership).toBeTruthy();
      expect(membership.status).toBe('pending');
    });
  });

  describe('leaveClub', () => {
    it('should leave club', async () => {
      // First join a club
      const publicClub = MOCK_CLUBS.find(c => c.isPublic === true && !c.requiresApproval);
      await service.joinClub(publicClub!.id, 'new-user-id-3');
      
      // Then leave
      await expect(service.leaveClub(publicClub!.id, 'new-user-id-3')).resolves.toBeUndefined();
    });

    it('should throw for non-member', async () => {
      await expect(service.leaveClub('club-1', 'non-member-user')).rejects.toThrow('Not a member of this club');
    });
  });

  describe('approveMember', () => {
    it('should approve pending membership', async () => {
      const pendingMembership = MOCK_MEMBERSHIPS.find(m => m.status === 'pending');
      expect(pendingMembership).toBeTruthy();
      
      await expect(service.approveMember(pendingMembership!.clubId, pendingMembership!.id)).resolves.toBeUndefined();
    });
  });

  describe('rejectMember', () => {
    it('should reject pending membership', async () => {
      const pendingMembership = MOCK_MEMBERSHIPS.find(m => m.status === 'pending');
      expect(pendingMembership).toBeTruthy();
      
      await expect(service.rejectMember(pendingMembership!.clubId, pendingMembership!.id)).resolves.toBeUndefined();
    });
  });

  describe('getUserMembership', () => {
    it('should return user membership', () => {
      const membership = service.getUserMembership(MOCK_CLUBS[0].id, MOCK_CURRENT_USER.id);
      expect(membership).toBeTruthy();
    });

    it('should return null for non-member', () => {
      const membership = service.getUserMembership('non-existent', 'non-existent');
      expect(membership).toBeNull();
    });
  });

  describe('isMember', () => {
    it('should return true for active member', () => {
      const clubId = MOCK_CLUBS[0].id;
      expect(service.isMember(clubId, MOCK_CURRENT_USER.id)).toBe(true);
    });

    it('should return false for non-member', () => {
      expect(service.isMember('non-existent', 'non-existent')).toBe(false);
    });
  });

  describe('getClubMembersSync', () => {
    it('should return club members', () => {
      const clubId = MOCK_CLUBS[0].id;
      const members = service.getClubMembersSync(clubId);
      
      expect(members).toBeInstanceOf(Array);
      expect(members.every(m => m.clubId === clubId && m.status === 'active')).toBe(true);
    });
  });

  describe('getPendingMembersSync', () => {
    it('should return pending members', () => {
      const clubId = MOCK_CLUBS[0].id;
      const members = service.getPendingMembersSync(clubId);
      
      expect(members).toBeInstanceOf(Array);
      expect(members.every(m => m.clubId === clubId && m.status === 'pending')).toBe(true);
    });
  });

  describe('canManageClub', () => {
    it('should return true for president', () => {
      const clubId = MOCK_CLUBS[0].id;
      const presidentId = MOCK_CLUBS[0].presidentId;
      expect(service.canManageClub(clubId, presidentId)).toBe(true);
    });
  });
});