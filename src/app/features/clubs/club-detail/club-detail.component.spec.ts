import { signal, type WritableSignal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ClubDetailComponent } from './club-detail.component';
import { ClubService } from '../../../core/services/club.service';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Club, ClubMember, ClubMembership } from '../../../core/models';

function makeClub(over: Partial<Club> = {}): Club {
  return {
    id: 'club-1',
    name: 'Real Club',
    description: 'Real description',
    category: 'academic',
    tags: [],
    presidentId: 'p',
    presidentName: 'Real President',
    memberCount: 7,
    isPublic: true,
    requiresApproval: true,
    approvalStatus: 'approved',
    createdBy: 'p',
    isJoined: false,
    socialLinks: { website: 'https://real.example.org' },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

function member(over: Partial<ClubMember> = {}): ClubMember {
  return { id: 'm1', clubId: 'club-1', userId: 'u7', role: 'member', status: 'pending', joinedAt: new Date(), userName: 'Ada Lovelace', ...over };
}

function membership(status: ClubMembership['status']): ClubMembership {
  return { id: 'mine', clubId: 'club-1', userId: 'me', role: 'member', status, joinedAt: new Date() };
}

interface Access {
  canManage?: boolean;
  canEdit?: boolean;
  isAdmin?: boolean;
}

describe('ClubDetailComponent', () => {
  let fixture: ComponentFixture<ClubDetailComponent>;
  let component: ClubDetailComponent;
  let el: HTMLElement;
  let cache: WritableSignal<Club[]>;
  let clubService: Record<
    'getClub' | 'joinClub' | 'leaveClub' | 'approveMember' | 'rejectMember' | 'getPendingMembers' | 'getClubMembers',
    jest.Mock
  > & { clubs: typeof cache };
  let eventService: { getClubEvents: jest.Mock };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock };

  /** What the service's own re-read after an action would put in its cache. */
  const serverNowSays = (over: Partial<Club>) => cache.update(list => list.map(c => ({ ...c, ...over })));
  const query = (testId: string) => el.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  /** Mocks resolve in microtasks that zone cannot see through native `await`; a macrotask lets them all land. */
  const settle = async () => {
    await fixture.whenStable();
    await new Promise<void>(r => setTimeout(r));
    fixture.detectChanges();
  };

  async function setup(routeId: string | null, club: Club | null = makeClub(), access: Access = {}): Promise<void> {
    cache = signal<Club[]>([]);
    clubService = {
      getClub: jest.fn(async () => {
        if (club) cache.set([club]);
        return club;
      }),
      joinClub: jest.fn(),
      leaveClub: jest.fn(),
      approveMember: jest.fn(),
      rejectMember: jest.fn(),
      getPendingMembers: jest.fn().mockResolvedValue([]),
      getClubMembers: jest.fn().mockResolvedValue([]),
      clubs: cache,
    };
    eventService = { getClubEvents: jest.fn().mockResolvedValue([]) };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
    const auth = {
      canManageClub: () => !!access.canManage,
      canEditClub: () => !!access.canEdit,
      isAdmin: () => !!access.isAdmin,
    };
    await TestBed.configureTestingModule({
      imports: [ClubDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ClubService, useValue: clubService },
        { provide: EventService, useValue: eventService },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ClubDetailComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await settle();
  }

  it('renders a not-found view when the route id matches no club, and fabricates no id', async () => {
    await setup('nope', null);

    expect(clubService.getClub).toHaveBeenCalledWith('nope');
    expect(query('club-not-found')).not.toBeNull();
    expect(el.textContent).not.toContain('Real Club');
  });

  it('looks nothing up, and renders not-found, when the route has no id', async () => {
    await setup(null);

    expect(clubService.getClub).not.toHaveBeenCalled();
    expect(query('club-not-found')).not.toBeNull();
  });

  it('renders the served club and only the social links it actually has', async () => {
    await setup('club-1');
    const text = el.textContent ?? '';
    expect(text).toContain('Real Club');
    expect(text).toContain('Real President');
    expect(text).toContain('real.example.org');
    expect(text).not.toContain('aiml.episup.edu');
    expect(el.querySelectorAll('a.connect-link').length).toBe(1);
  });

  describe('joining', () => {
    it('join calls ClubService.joinClub and renders "Pending approval" for an approval-gated club', async () => {
      await setup('club-1');
      clubService.joinClub.mockImplementation(async () => {
        serverNowSays({ myMembershipStatus: 'pending' });
        return membership('pending');
      });

      query('join-button')!.click();
      await settle();

      expect(clubService.joinClub).toHaveBeenCalledWith('club-1');
      expect(query('pending-approval')?.textContent).toContain('Pending approval');
      expect(query('join-button')).toBeNull();
    });

    it("shows a pending request the server reports, so the badge survives a reload", async () => {
      await setup('club-1', makeClub({ myMembershipStatus: 'pending' }));

      expect(query('pending-approval')?.textContent).toContain('Pending approval');
      expect(query('withdraw-button')).not.toBeNull();
      expect(query('join-button')).toBeNull();
      expect(clubService.joinClub).not.toHaveBeenCalled();
    });

    it('a failed join shows an error and leaves the join button available', async () => {
      await setup('club-1');
      clubService.joinClub.mockRejectedValue(new HttpErrorResponse({ status: 403, error: { message: 'Not allowed' } }));

      await component.joinClub();
      fixture.detectChanges();

      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error.mock.calls[0].join(' ')).toContain('Not allowed');
      expect(query('join-button')).not.toBeNull();
    });

    it('says plainly when a request was declined, offers to clear it, and offers no join', async () => {
      await setup('club-1', makeClub({ myMembershipStatus: 'rejected' }));

      expect(query('request-declined')?.textContent).toContain('declined');
      expect(query('join-button')).toBeNull();

      clubService.leaveClub.mockImplementation(async () => serverNowSays({ myMembershipStatus: undefined }));
      query('clear-request-button')!.click();
      await settle();

      expect(clubService.leaveClub).toHaveBeenCalledWith('club-1');
      expect(query('join-button')).not.toBeNull();
    });
  });

  describe('leaving', () => {
    it('a member leaves; the join button returns and the count is the server copy', async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'member', myMembershipStatus: 'active' }));
      expect(el.textContent).toContain('Joined');
      clubService.leaveClub.mockImplementation(async () =>
        serverNowSays({ isJoined: false, myRole: undefined, myMembershipStatus: undefined, memberCount: 6 }),
      );

      query('leave-button')!.click();
      await settle();

      expect(clubService.leaveClub).toHaveBeenCalledWith('club-1');
      expect(query('join-button')).not.toBeNull();
      expect(el.textContent).toContain('6 Active Members');
      expect(toast.success).toHaveBeenCalledTimes(1);
    });

    it('an applicant withdraws a pending request', async () => {
      await setup('club-1', makeClub({ myMembershipStatus: 'pending' }));
      clubService.leaveClub.mockImplementation(async () => serverNowSays({ myMembershipStatus: undefined }));

      query('withdraw-button')!.click();
      await settle();

      expect(clubService.leaveClub).toHaveBeenCalledWith('club-1');
      expect(query('pending-approval')).toBeNull();
      expect(query('join-button')).not.toBeNull();
    });

    it("shows the server's SOLE_PRESIDENT explanation on the page and keeps the membership", async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'president', myMembershipStatus: 'active' }));
      clubService.leaveClub.mockRejectedValue(
        new HttpErrorResponse({
          status: 409,
          error: { code: 'SOLE_PRESIDENT', message: 'You are the only president of this club, and a club cannot be left without a president' },
        }),
      );

      await component.leave();
      fixture.detectChanges();

      expect(query('membership-error')?.textContent).toContain('only president of this club');
      expect(query('membership-error')?.getAttribute('role')).toBe('alert');
      expect(toast.success).not.toHaveBeenCalled();
      expect(query('leave-button')).not.toBeNull();
    });
  });

  describe('a club that is not approved', () => {
    it('shows its creator that it awaits review, links to the edit page, and offers no join', async () => {
      await setup('club-1', makeClub({ approvalStatus: 'pending', createdBy: 'me' }), { canEdit: true });

      expect(query('club-pending-review')?.textContent).toContain('Awaiting approval');
      expect(query('edit-club')?.getAttribute('href')).toBe('/clubs/club-1/edit');
      expect(query('join-button')).toBeNull();
    });

    it("shows the admin's rejection reason and how to resubmit", async () => {
      await setup('club-1', makeClub({ approvalStatus: 'rejected', rejectionReason: 'Charter is missing', createdBy: 'me' }), { canEdit: true });

      const banner = query('club-rejected');
      expect(banner?.textContent).toContain('Charter is missing');
      expect(banner?.textContent).toContain('resubmit');
      expect(query('join-button')).toBeNull();
    });

    it('offers no edit link to someone who may not edit', async () => {
      await setup('club-1');
      expect(query('edit-club')).toBeNull();
      expect(query('club-pending-review')).toBeNull();
      expect(query('club-rejected')).toBeNull();
    });
  });

  describe('membership requests', () => {
    it('lists pending requests by name for an officer, and approving one raises the count from the server', async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'officer', myMembershipStatus: 'active' }), { canManage: true });
      await setPending([member({ id: 'm1', userName: 'Ada Lovelace' }), member({ id: 'm2', userName: 'Alan Turing' })]);

      const panel = query('pending-requests')!;
      expect(panel.textContent).toContain('Ada Lovelace');
      expect(panel.textContent).toContain('Alan Turing');

      clubService.approveMember.mockImplementation(async () => serverNowSays({ memberCount: 8 }));
      clubService.getClubMembers.mockResolvedValue([member({ id: 'm1', status: 'active', userName: 'Ada Lovelace' })]);
      panel.querySelector<HTMLButtonElement>('button[aria-label="Approve Ada Lovelace"]')!.click();
      await settle();

      expect(clubService.approveMember).toHaveBeenCalledWith('club-1', 'm1');
      expect(query('pending-requests')!.textContent).not.toContain('Ada Lovelace');
      expect(query('pending-requests')!.textContent).toContain('Alan Turing');
      expect(el.textContent).toContain('8 Active Members');
      expect(query('member-list')!.textContent).toContain('Ada Lovelace');
    });

    it('declining a request removes it without touching the count', async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'president', myMembershipStatus: 'active' }), { canManage: true });
      await setPending([member({ id: 'm1', userName: 'Ada Lovelace' })]);
      clubService.rejectMember.mockResolvedValue(undefined);

      query('pending-requests')!.querySelector<HTMLButtonElement>('button[aria-label="Decline Ada Lovelace"]')!.click();
      await settle();

      expect(clubService.rejectMember).toHaveBeenCalledWith('club-1', 'm1');
      expect(query('pending-requests')!.textContent).toContain('No requests are waiting');
      expect(el.textContent).toContain('7 Active Members');
    });

    it('reports a failed decision and keeps the request listed', async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'officer', myMembershipStatus: 'active' }), { canManage: true });
      const request = member({ id: 'm1', userName: 'Ada Lovelace' });
      await setPending([request]);
      clubService.approveMember.mockRejectedValue(new HttpErrorResponse({ status: 409, error: { message: 'This membership has already been decided' } }));

      await component.decide(request, true);
      fixture.detectChanges();

      expect(toast.error.mock.calls[0].join(' ')).toContain('already been decided');
      expect(query('pending-requests')!.textContent).toContain('Ada Lovelace');
    });

    it('neither shows nor fetches the queue for a plain member, who still sees the member list', async () => {
      await setup('club-1', makeClub({ isJoined: true, myRole: 'member', myMembershipStatus: 'active' }));

      expect(clubService.getPendingMembers).not.toHaveBeenCalled();
      expect(query('pending-requests')).toBeNull();
      expect(clubService.getClubMembers).toHaveBeenCalledWith('club-1');
      expect(query('member-list')).not.toBeNull();
    });

    it('does not ask a non-member for the member list, which the server keeps to members', async () => {
      await setup('club-1');
      expect(clubService.getClubMembers).not.toHaveBeenCalled();
      expect(query('member-list')).toBeNull();
    });

    /** The queue loads after the club; re-render once it lands. */
    async function setPending(rows: ClubMember[]): Promise<void> {
      clubService.getPendingMembers.mockResolvedValue(rows);
      await component.loadMembership();
      await settle();
    }
  });
});
