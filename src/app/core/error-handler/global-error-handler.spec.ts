import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { GlobalErrorHandler } from './global-error-handler';
import { LoggerService } from '../logging/logger.service';

describe('GlobalErrorHandler', () => {
  let handler: GlobalErrorHandler;
  let navigate: jest.Mock;

  beforeEach(() => {
    navigate = jest.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        GlobalErrorHandler,
        { provide: Router, useValue: { navigate } },
        { provide: LoggerService, useValue: { error: jest.fn() } },
      ],
    });
    handler = TestBed.inject(GlobalErrorHandler);
  });

  it('sends an ordinary programming error to the error page', () => {
    handler.handleError(new TypeError('x is undefined'));
    expect(navigate).toHaveBeenCalledWith(['/error'], expect.anything());
  });

  it('does not downgrade a real failure because its message happens to contain the word Navigation', () => {
    handler.handleError(new Error('Navigation bar crashed while rendering'));
    expect(navigate).toHaveBeenCalledWith(['/error'], expect.anything());
  });

  it('treats a canceled router navigation as non-critical, by its type', () => {
    const canceled = Object.assign(new Error('Navigation canceled'), { ngNavigationCancelingError: true });
    handler.handleError(canceled);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('treats a lazy chunk that failed to load as non-critical', () => {
    const chunk = new Error('Loading chunk 7 failed');
    chunk.name = 'ChunkLoadError';
    handler.handleError(chunk);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('treats a 4xx response as non-critical', () => {
    handler.handleError(new HttpErrorResponse({ status: 404 }));
    expect(navigate).not.toHaveBeenCalled();
  });
});
