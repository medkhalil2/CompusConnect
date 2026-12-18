import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LoginComponent } from './login.component';
import { AuthService } from '../../../core/services/auth.service';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: jest.fn(), error: () => null } },
        { provide: MatSnackBar, useValue: { open: jest.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('states no figure or capability the product does not have', () => {
    const text = el.textContent ?? '';
    for (const invented of ['120+', '256-Bit', 'TLS Managed', 'SSO GATE', 'Duo', '2FA', 'demo123', 'idle timeout', 'domain required']) {
      expect(text).not.toContain(invented);
    }
  });

  it('names the academic year from the calendar rather than a fixed one', () => {
    const now = new Date();
    const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
    expect(el.textContent).toContain(`AY ${start}-${start + 1}`);
  });

  it('does not call the API with an empty password and asks for it instead', async () => {
    const auth = TestBed.inject(AuthService) as unknown as { login: jest.Mock };
    const snack = TestBed.inject(MatSnackBar) as unknown as { open: jest.Mock };
    component.selectRole('student');
    await component.handleLogin();
    expect(auth.login).not.toHaveBeenCalled();
    expect(snack.open).toHaveBeenCalledWith('Enter your password', 'OK', expect.anything());
  });

  it('fills a demo account email without inventing its password', () => {
    component.password = 'typed-by-user';
    component.selectRole('faculty');
    expect(component.email).toBe('faculty@episup.edu');
    // The seed password comes from SEED_DEMO_PASSWORD on the server; the client cannot know it.
    expect(component.password).toBe('');
  });
});
