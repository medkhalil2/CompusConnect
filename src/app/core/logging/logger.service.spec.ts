import { TestBed } from '@angular/core/testing';
import { LoggerService } from './logger.service';

describe('LoggerService', () => {
  let logger: LoggerService;
  let consoleSpies: Record<'debug' | 'info' | 'warn' | 'error', jest.SpyInstance>;

  beforeEach(() => {
    consoleSpies = {
      debug: jest.spyOn(console, 'debug').mockImplementation(() => undefined),
      info: jest.spyOn(console, 'info').mockImplementation(() => undefined),
      warn: jest.spyOn(console, 'warn').mockImplementation(() => undefined),
      error: jest.spyOn(console, 'error').mockImplementation(() => undefined),
    };
    logger = TestBed.inject(LoggerService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('writes each level to the matching console method outside production and buffers the entry', () => {
    logger.debug('d');
    logger.info('i', { a: 1 });
    logger.warn('w');
    logger.error('e');

    for (const level of ['debug', 'info', 'warn', 'error'] as const) {
      expect(consoleSpies[level]).toHaveBeenCalledTimes(1);
    }
    expect(consoleSpies.info.mock.calls[0][0]).toContain('[INFO] i');
    expect(consoleSpies.info.mock.calls[0][2]).toEqual({ a: 1 });
    expect(consoleSpies.debug.mock.calls[0][2]).toBe('');
    expect(logger.getBufferedLogs().map(e => [e.level, e.message])).toEqual([
      ['debug', 'd'], ['info', 'i'], ['warn', 'w'], ['error', 'e'],
    ]);
  });

  it('keeps only the newest 100 entries', () => {
    for (let i = 0; i < 105; i++) logger.info(`m${i}`);
    const logs = logger.getBufferedLogs();
    expect(logs).toHaveLength(100);
    expect(logs[0].message).toBe('m5');
    expect(logs[99].message).toBe('m104');
  });

  it('getBufferedLogs returns a copy and clearBuffer empties the buffer', () => {
    logger.info('x');
    logger.getBufferedLogs().pop();
    expect(logger.getBufferedLogs()).toHaveLength(1);
    logger.clearBuffer();
    expect(logger.getBufferedLogs()).toEqual([]);
  });

  describe('flush', () => {
    const originalFetch = globalThis.fetch;
    afterEach(() => { globalThis.fetch = originalFetch; });

    it('does nothing when the buffer is empty', async () => {
      const fetchMock = jest.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;
      await logger.flush();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('posts the buffered logs once and empties the buffer', async () => {
      const fetchMock = jest.fn().mockResolvedValue({ ok: true });
      globalThis.fetch = fetchMock as unknown as typeof fetch;
      logger.info('hello');
      await logger.flush();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/logs');
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body).logs[0].message).toBe('hello');
      expect(logger.getBufferedLogs()).toEqual([]);
    });

    it('swallows a network failure rather than throwing', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
      logger.info('hello');
      await expect(logger.flush()).resolves.toBeUndefined();
    });
  });
});
