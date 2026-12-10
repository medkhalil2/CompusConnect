import { TestBed } from '@angular/core/testing';
import { LoadingService } from './loading.service';

describe('LoadingService', () => {
  let service: LoadingService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LoadingService],
    });
    service = TestBed.inject(LoadingService);
  });

  describe('initial state', () => {
    it('should have loading signal as false', () => {
      expect(service.loading()).toBe(false);
    });

    it('should have message signal as null', () => {
      expect(service.message()).toBeNull();
    });
  });

  describe('show', () => {
    it('should set loading to true', () => {
      service.show();
      expect(service.loading()).toBe(true);
    });

    it('should set message when provided', () => {
      service.show('Loading data...');
      expect(service.message()).toBe('Loading data...');
    });

    it('should set message to null when not provided', () => {
      service.show();
      expect(service.message()).toBeNull();
    });
  });

  describe('hide', () => {
    it('should set loading to false', () => {
      service.show();
      service.hide();
      expect(service.loading()).toBe(false);
    });

    it('should set message to null', () => {
      service.show('Loading...');
      service.hide();
      expect(service.message()).toBeNull();
    });
  });

  describe('setMessage', () => {
    it('should update message without changing loading state', () => {
      service.show();
      expect(service.loading()).toBe(true);
      
      service.setMessage('New message');
      expect(service.message()).toBe('New message');
      expect(service.loading()).toBe(true);
    });

    it('should work when loading is false', () => {
      service.setMessage('Message without loading');
      expect(service.message()).toBe('Message without loading');
      expect(service.loading()).toBe(false);
    });
  });

  describe('multiple show/hide calls', () => {
    it('should handle multiple show calls', () => {
      service.show('First');
      service.show('Second');
      expect(service.loading()).toBe(true);
      expect(service.message()).toBe('Second');
    });

    it('should handle hide after multiple shows', () => {
      service.show('First');
      service.show('Second');
      service.hide();
      expect(service.loading()).toBe(false);
      expect(service.message()).toBeNull();
    });
  });
});