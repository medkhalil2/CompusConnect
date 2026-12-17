import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { RegisterComponent } from './register.component';
import { AuthService } from '../../../core/services/auth.service';

describe('RegisterComponent', () => {
  it('offers no role choice: public signup can only ever create a student', () => {
    TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideRouter([]), provideNoopAnimations(), { provide: AuthService, useValue: { register: jest.fn() } }],
    });
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.registerForm.get('role')).toBeNull();
    expect(text).not.toMatch(/Club Organizer|Faculty\/Staff|I am a/);
  });
});
