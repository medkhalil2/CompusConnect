import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ClubFormComponent } from './club-form.component';
import { ClubService } from '../../../core/services/club.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ClubFormComponent', () => {
  let component: ClubFormComponent;
  let clubService: { createClub: jest.Mock; updateClub: jest.Mock; getClub: jest.Mock };
  let navigate: jest.SpyInstance;

  async function setup(routeId: string | null): Promise<void> {
    clubService = { createClub: jest.fn(), updateClub: jest.fn(), getClub: jest.fn().mockResolvedValue(null) };
    await TestBed.configureTestingModule({
      imports: [ClubFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: ClubService, useValue: clubService },
        { provide: ToastService, useValue: { error: jest.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
      ],
    }).compileComponents();
    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component = TestBed.createComponent(ClubFormComponent).componentInstance;
    component.clubForm.patchValue({ name: 'N', description: 'D', category: 'academic' });
  }

  beforeEach(() => setup(null));

  it('sends only the fields the server accepts, never a president, and opens the new club', async () => {
    component.clubForm.patchValue({ website: 'https://ok.example.org', instagram: '' });
    clubService.createClub.mockResolvedValue({ id: 'new-club' });

    await component.onSubmit();

    expect(clubService.createClub).toHaveBeenCalledWith({
      name: 'N',
      shortDescription: '',
      description: 'D',
      category: 'academic',
      isPublic: true,
      requiresApproval: false,
      tags: [],
      socialLinks: { website: 'https://ok.example.org', instagram: undefined, linkedin: undefined, discord: undefined },
    });
    const body = clubService.createClub.mock.calls[0][0];
    for (const key of ['presidentId', 'presidentName', 'website', 'approvalStatus']) expect(body).not.toHaveProperty(key);
    // The club page shows whether it is live or awaiting review.
    expect(navigate).toHaveBeenCalledWith(['/clubs', 'new-club']);
  });

  it('resubmits an edited club and opens its page, where its review state shows', async () => {
    TestBed.resetTestingModule();
    await setup('club-9');
    clubService.updateClub.mockResolvedValue({ id: 'club-9', approvalStatus: 'pending' });

    await component.onSubmit();

    expect(clubService.updateClub).toHaveBeenCalledWith('club-9', expect.objectContaining({ name: 'N', description: 'D' }));
    expect(navigate).toHaveBeenCalledWith(['/clubs', 'club-9']);
  });

  it('rejects a social link that is not a URL', () => {
    expect(component.clubForm.valid).toBe(true);

    component.clubForm.patchValue({ website: 'just words' });
    expect(component.clubForm.get('website')!.hasError('url')).toBe(true);
    expect(component.clubForm.invalid).toBe(true);

    component.clubForm.patchValue({ website: 'https://ok.example.org', discord: 'javascript:alert(1)' });
    expect(component.clubForm.get('discord')!.hasError('url')).toBe(true);

    component.clubForm.patchValue({ discord: 'https://discord.gg/abc' });
    expect(component.clubForm.valid).toBe(true);
  });

  it('prevents a double submit while the form is saving', async () => {
    let finish!: (club: { id: string }) => void;
    clubService.createClub.mockReturnValue(new Promise<{ id: string }>(r => (finish = r)));

    const first = component.onSubmit();
    await component.onSubmit();
    expect(clubService.createClub).toHaveBeenCalledTimes(1);

    finish({ id: 'c' });
    await first;
    expect(component.loading()).toBe(false);
  });
});
