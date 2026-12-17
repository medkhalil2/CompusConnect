import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ClubFormComponent } from './club-form.component';
import { ClubService } from '../../../core/services/club.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ClubFormComponent', () => {
  let component: ClubFormComponent;
  let clubService: { createClub: jest.Mock; updateClub: jest.Mock; getClub: jest.Mock };

  beforeEach(async () => {
    clubService = { createClub: jest.fn(), updateClub: jest.fn(), getClub: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [ClubFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: ClubService, useValue: clubService },
        { provide: AuthService, useValue: { currentUser: () => ({ id: 'u1', firstName: 'A', lastName: 'B' }) } },
        { provide: ToastService, useValue: { error: jest.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();
    component = TestBed.createComponent(ClubFormComponent).componentInstance;
    component.clubForm.patchValue({ name: 'N', description: 'D', category: 'academic' });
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
    let finish!: () => void;
    clubService.createClub.mockReturnValue(new Promise<void>(r => (finish = r)));
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const first = component.onSubmit();
    await component.onSubmit();
    expect(clubService.createClub).toHaveBeenCalledTimes(1);

    finish();
    await first;
    expect(component.loading()).toBe(false);
  });
});
