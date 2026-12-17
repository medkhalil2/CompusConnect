import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideNativeDateAdapter } from '@angular/material/core';
import { EventFormComponent } from './event-form.component';
import { EventService } from '../../../core/services/event.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

describe('EventFormComponent', () => {
  let component: EventFormComponent;
  let eventService: { createEvent: jest.Mock; updateEvent: jest.Mock; getEvent: jest.Mock };
  let toast: { error: jest.Mock };

  beforeEach(async () => {
    eventService = { createEvent: jest.fn(), updateEvent: jest.fn(), getEvent: jest.fn() };
    toast = { error: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [EventFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: EventService, useValue: eventService },
        { provide: AuthService, useValue: { currentUser: () => ({ id: 'u1', firstName: 'A', lastName: 'B' }) } },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();
    component = TestBed.createComponent(EventFormComponent).componentInstance;
  });

  function fillValid(): void {
    component.eventForm.patchValue({
      title: 'T',
      description: 'D',
      location: 'L',
      startDate: new Date('2030-01-01T10:00:00Z'),
      endDate: new Date('2030-01-01T12:00:00Z'),
    });
  }

  it('accepts a complete, consistent form', () => {
    fillValid();
    expect(component.eventForm.valid).toBe(true);
  });

  it('rejects a form whose endDate is not after its startDate', () => {
    fillValid();
    component.eventForm.patchValue({ endDate: new Date('2030-01-01T10:00:00Z') });
    expect(component.eventForm.get('endDate')!.hasError('dateRange')).toBe(true);
    expect(component.eventForm.invalid).toBe(true);

    component.eventForm.patchValue({ endDate: new Date('2029-12-31T10:00:00Z') });
    expect(component.eventForm.invalid).toBe(true);
  });

  it('re-validates the end date when the start date moves past it', () => {
    fillValid();
    component.eventForm.patchValue({ startDate: new Date('2030-01-02T10:00:00Z') });
    expect(component.eventForm.get('endDate')!.hasError('dateRange')).toBe(true);
  });

  it('requires meetingUrl when isOnline is checked', () => {
    fillValid();
    component.eventForm.patchValue({ isOnline: true });
    expect(component.eventForm.get('meetingUrl')!.hasError('required')).toBe(true);
    expect(component.eventForm.invalid).toBe(true);

    component.eventForm.patchValue({ meetingUrl: 'https://zoom.us/j/1' });
    expect(component.eventForm.valid).toBe(true);

    component.eventForm.patchValue({ isOnline: false, meetingUrl: '' });
    expect(component.eventForm.valid).toBe(true);
  });

  it('rejects a meetingUrl that is not a URL', () => {
    fillValid();
    component.eventForm.patchValue({ meetingUrl: 'not a url' });
    expect(component.eventForm.get('meetingUrl')!.hasError('url')).toBe(true);
  });

  it('rejects a maxCapacity below 1', () => {
    fillValid();
    for (const bad of [0, -3]) {
      component.eventForm.patchValue({ maxCapacity: bad });
      expect(component.eventForm.get('maxCapacity')!.hasError('min')).toBe(true);
    }
    component.eventForm.patchValue({ maxCapacity: 1 });
    expect(component.eventForm.valid).toBe(true);
    component.eventForm.patchValue({ maxCapacity: null });
    expect(component.eventForm.valid).toBe(true);
  });

  it('prevents a double submit while the form is saving', async () => {
    fillValid();
    let finish!: () => void;
    eventService.createEvent.mockReturnValue(new Promise<void>(r => (finish = r)));
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const first = component.onSubmit();
    await component.onSubmit();
    expect(eventService.createEvent).toHaveBeenCalledTimes(1);

    finish();
    await first;
    expect(component.loading()).toBe(false);
  });

  it('shows the server error and re-enables the form when saving fails', async () => {
    fillValid();
    eventService.createEvent.mockRejectedValue({ error: { code: 'INVALID_DATE_RANGE', message: 'endDate must be after startDate' } });

    await component.onSubmit();

    expect(toast.error.mock.calls[0].join(' ')).toContain('endDate must be after startDate');
    expect(component.loading()).toBe(false);
  });

  it('sends no meetingUrl key for an in-person event', async () => {
    fillValid();
    eventService.createEvent.mockResolvedValue({});
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await component.onSubmit();

    expect(eventService.createEvent.mock.calls[0][0]).not.toHaveProperty('meetingUrl');
  });
});
