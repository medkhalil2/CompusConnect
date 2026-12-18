import { signal, type WritableSignal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ClubsComponent } from './clubs.component';
import { ClubService } from '../../core/services/club.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Club, ClubMembership } from '../../core/models';

function makeClub(id: string, over: Partial<Club> = {}): Club {
  return {
    id,
    name: `Club ${id}`,
    description: 'd',
    category: 'academic',
    tags: [],
    presidentId: 'p',
    presidentName: 'Pres',
    memberCount: 10,
    isPublic: true,
    requiresApproval: false,
    approvalStatus: 'approved',
    createdBy: 'p',
    isJoined: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

function membership(clubId: string, status: ClubMembership['status']): ClubMembership {
  return { id: 'm1', clubId, userId: 'u1', role: 'member', status, joinedAt: new Date() };
}

describe('ClubsComponent', () => {
  let fixture: ComponentFixture<ClubsComponent>;
  let component: ClubsComponent;
  let el: HTMLElement;
  let cache: WritableSignal<Club[]>;
  let clubService: { getClubs: jest.Mock; joinClub: jest.Mock; clubs: () => Club[] };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock };
  let open: Club;
  let gated: Club;

  beforeEach(async () => {
    open = makeClub('open');
    gated = makeClub('gated', { requiresApproval: true });
    cache = signal([open, gated]);
    clubService = {
      getClubs: jest.fn().mockResolvedValue({ data: [open, gated], total: 2, page: 1, limit: 12, totalPages: 1 }),
      joinClub: jest.fn(),
      clubs: cache,
    };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [ClubsComponent],
      providers: [
        provideRouter([]),
        { provide: ClubService, useValue: clubService },
        { provide: AuthService, useValue: {} },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ClubsComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const card = (name: string) =>
    Array.from(el.querySelectorAll<HTMLElement>('.club-card')).find(c => c.querySelector('.club-title')?.textContent?.trim() === name)!;

  async function reloadWith(clubs: Club[]): Promise<void> {
    clubService.getClubs.mockResolvedValue({ data: clubs, total: clubs.length, page: 1, limit: 20, totalPages: 1 });
    await component.load();
    fixture.detectChanges();
  }

  it('joinClub calls ClubService.joinClub and renders "Pending approval" for an approval-gated club', async () => {
    clubService.joinClub.mockImplementation(async () => {
      cache.set([open, { ...gated, myMembershipStatus: 'pending' }]);
      return membership('gated', 'pending');
    });

    await component.joinClub(gated);
    fixture.detectChanges();

    expect(clubService.joinClub).toHaveBeenCalledWith('gated');
    expect(card('Club gated').querySelector('[data-testid="pending-approval"]')?.textContent).toContain('Pending approval');
    // The model object is never mutated; the server decides membership.
    expect(gated.isJoined).toBe(false);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows a pending request the server reports after a reload, with no join button', async () => {
    await reloadWith([open, makeClub('gated', { requiresApproval: true, myMembershipStatus: 'pending' })]);

    const gatedCard = card('Club gated');
    expect(gatedCard.querySelector('[data-testid="pending-approval"]')).not.toBeNull();
    expect(gatedCard.querySelector('[data-testid="join-button"]')).toBeNull();
    expect(card('Club open').querySelector('[data-testid="join-button"]')).not.toBeNull();
  });

  it("shows a creator's club under review or rejected for what it is, with no join button", async () => {
    await reloadWith([
      makeClub('mine', { approvalStatus: 'pending', createdBy: 'me' }),
      makeClub('turned', { approvalStatus: 'rejected', createdBy: 'me', rejectionReason: 'Too vague' }),
    ]);

    expect(card('Club mine').querySelector('[data-testid="club-review-status"]')?.textContent).toContain('Awaiting approval');
    expect(card('Club turned').querySelector('[data-testid="club-review-status"]')?.textContent).toContain('Not approved');
    expect(el.querySelector('[data-testid="join-button"]')).toBeNull();
  });

  it('shows a declined request as declined rather than offering a join the server would refuse', async () => {
    await reloadWith([makeClub('gated', { requiresApproval: true, myMembershipStatus: 'rejected' })]);

    expect(card('Club gated').textContent).toContain('Request declined');
    expect(el.querySelector('[data-testid="join-button"]')).toBeNull();
  });

  it('invents no meeting time, location or ranking when the club has none', async () => {
    await reloadWith([makeClub('bare'), makeClub('full', { meetingTime: 'Fridays 4:00 PM', location: 'Physics Annex 210' })]);

    expect(card('Club bare').textContent).not.toContain('Wednesdays');
    expect(card('Club bare').textContent).not.toContain('to be announced');
    expect(card('Club full').textContent).toContain('Fridays 4:00 PM');
    expect(card('Club full').textContent).toContain('Physics Annex 210');
    expect(el.textContent).not.toContain('Activity Index');
  });

  it('joining an open club takes the server-refreshed copy rather than flipping the flag locally', async () => {
    clubService.joinClub.mockImplementation(async () => {
      cache.set([{ ...open, isJoined: true, memberCount: 11 }, gated]);
      return membership('open', 'active');
    });

    await component.joinClub(open);
    fixture.detectChanges();

    expect(open.isJoined).toBe(false);
    expect(component.filteredClubs().find(c => c.id === 'open')).toMatchObject({ isJoined: true, memberCount: 11 });
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('shows an error and no success toast when joining fails', async () => {
    clubService.joinClub.mockRejectedValue(new HttpErrorResponse({ status: 409, error: { code: 'CONFLICT', message: 'Already a member' } }));

    await component.joinClub(open);

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error.mock.calls[0].join(' ')).toContain('Already a member');
    expect(component.filteredClubs().find(c => c.id === 'open')!.isJoined).toBe(false);
  });

  it('sends one join request for a double click', async () => {
    let finish!: (m: ClubMembership) => void;
    clubService.joinClub.mockReturnValue(new Promise<ClubMembership>(r => (finish = r)));

    const first = component.joinClub(open);
    await component.joinClub(open);
    expect(clubService.joinClub).toHaveBeenCalledTimes(1);

    finish(membership('open', 'pending'));
    await first;
  });

  it('renders club and member counts derived from the service response, with no invented tiles', () => {
    expect(el.querySelector('[data-testid="kpi-chapters"]')?.textContent?.trim()).toBe('2');
    expect(el.querySelector('[data-testid="kpi-members"]')?.textContent?.trim()).toBe('20');
    const text = el.textContent ?? '';
    for (const invented of ['128', '4,812', '120+', 'Fall Semester', 'WEEKLY SESSIONS', 'CHARTERS PENDING']) expect(text).not.toContain(invented);
  });

  it('labels the member figure as partial when the server paged the list', async () => {
    clubService.getClubs.mockResolvedValue({ data: [open, gated], total: 50, page: 1, limit: 2, totalPages: 25 });
    await component.load();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="kpi-chapters"]')?.textContent?.trim()).toBe('50');
    expect(el.textContent).toContain('Members (listed clubs)');
  });

  it('shows a placeholder, not a number, before the first load completes', () => {
    component.totalClubs.set(null);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="kpi-chapters"]')?.textContent?.trim()).toBe('—');
  });

  it('shows a load error instead of an unhandled rejection when the list cannot be fetched', async () => {
    clubService.getClubs.mockRejectedValue(new HttpErrorResponse({ status: 500, error: { message: 'down' } }));

    await component.load();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="clubs-load-error"]')?.textContent).toContain('down');
  });
});
