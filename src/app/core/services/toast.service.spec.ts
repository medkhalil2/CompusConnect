import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let toast: ToastService;

  beforeEach(() => {
    jest.useFakeTimers();
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => jest.useRealTimers());

  it('each helper adds a toast of its own type with a unique id', () => {
    toast.success('s', 'sm');
    toast.error('e');
    toast.info('i');
    toast.warning('w');

    const list = toast.toasts();
    expect(list.map(t => t.type)).toEqual(['success', 'error', 'info', 'warning']);
    expect(list[0]).toMatchObject({ title: 's', message: 'sm' });
    expect(new Set(list.map(t => t.id)).size).toBe(4);
  });

  it('dismisses a toast automatically after the default 4s', () => {
    toast.info('gone soon');
    jest.advanceTimersByTime(3999);
    expect(toast.toasts()).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(toast.toasts()).toHaveLength(0);
  });

  it('honours a custom duration, and a zero duration is sticky', () => {
    toast.show({ type: 'info', title: 'short', duration: 100 });
    toast.show({ type: 'error', title: 'sticky', duration: 0 });
    jest.advanceTimersByTime(100);
    expect(toast.toasts().map(t => t.title)).toEqual(['sticky']);
    jest.advanceTimersByTime(60_000);
    expect(toast.toasts().map(t => t.title)).toEqual(['sticky']);
  });

  it('dismiss removes only the named toast', () => {
    toast.show({ type: 'info', title: 'a', duration: 0 });
    toast.show({ type: 'info', title: 'b', duration: 0 });
    toast.dismiss(toast.toasts()[0].id);
    expect(toast.toasts().map(t => t.title)).toEqual(['b']);
  });
});
