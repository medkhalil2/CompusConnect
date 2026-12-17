import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ClubDetailComponent } from './club-detail.component';
import { ClubService } from '../../../core/services/club.service';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Club } from '../../../core/models';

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
    isJoined: false,
    socialLinks: { website: 'https://real.example.org' },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

describe('ClubDetailComponent', () => {
  let fixture: ComponentFixture<ClubDetailComponent>;
  let component: ClubDetailComponent;
  let el: HTMLElement;
  let clubService: { getClub: jest.Mock; joinClub: jest.Mock; isPending: jest.Mock; clubs: () => Club[] };
  let eventService: { getClubEvents: jest.Mock };
  let toast: { success: jest.Mock; error: jest.Mock; info: jest.Mock };

  async function setup(routeId: string | null, club: Club | null = makeClub()): Promise<void> {
    clubService = {
      getClub: jest.fn().mockResolvedValue(club),
      joinClub: jest.fn(),
      isPending: jest.fn().mockReturnValue(false),
      clubs: () => (club ? [club] : []),
    };
    eventService = { getClubEvents: jest.fn().mockResolvedValue([]) };
    toast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [ClubDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ClubService, useValue: clubService },
        { provide: EventService, useValue: eventService },
        { provide: AuthService, useValue: {} },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ClubDetailComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders a not-found view when the route id matches no club, and fabricates no id', async () => {
    await setup('nope', null);

    expect(clubService.getClub).toHaveBeenCalledWith('nope');
    expect(el.querySelector('[data-testid="club-not-found"]')).not.toBeNull();
    expect(el.textContent).not.toContain('Real Club');
  });

  it('looks nothing up, and renders not-found, when the route has no id', async () => {
    await setup(null);

    expect(clubService.getClub).not.toHaveBeenCalled();
    expect(el.querySelector('[data-testid="club-not-found"]')).not.toBeNull();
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

  it('join calls ClubService.joinClub and renders "Pending approval" for an approval-gated club', async () => {
    await setup('club-1');
    clubService.joinClub.mockResolvedValue({ id: 'm', clubId: 'club-1', userId: 'u', role: 'member', status: 'pending', joinedAt: new Date() });

    el.querySelector<HTMLButtonElement>('[data-testid="join-button"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(clubService.joinClub).toHaveBeenCalledWith('club-1');
    expect(el.querySelector('[data-testid="pending-approval"]')?.textContent).toContain('Pending approval');
    expect(el.querySelector('[data-testid="join-button"]')).toBeNull();
  });

  it('a failed join shows an error and leaves the join button available', async () => {
    await setup('club-1');
    clubService.joinClub.mockRejectedValue(new HttpErrorResponse({ status: 403, error: { message: 'Not allowed' } }));

    await component.joinClub();
    fixture.detectChanges();

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error.mock.calls[0].join(' ')).toContain('Not allowed');
    expect(el.querySelector('[data-testid="join-button"]')).not.toBeNull();
  });
});
