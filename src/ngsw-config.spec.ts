import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Generator, type Config, type Filesystem } from '@angular/service-worker/config';

/**
 * Every API response belongs to the user who asked for it, and many are viewer-specific (`isJoined`,
 * ticket codes, `/auth/me`). The service worker caches per URL, not per user, so it must never answer
 * an API request from a cache, and must never answer an API navigation with the app shell.
 */
const API_PATHS = [
  '/api/auth/me',
  '/api/auth/refresh',
  '/api/events?page=1&limit=12',
  '/api/events/507f1f77bcf86cd799439011',
  '/api/clubs/507f1f77bcf86cd799439011',
  '/api/announcements',
  '/api/notifications?page=1',
  '/api/me/registrations',
  '/api/admin/stats',
  '/socket.io/?EIO=4&transport=polling',
];
const ORIGIN = 'https://campus.example.edu';

/** The shape `Generator.process` emits into ngsw.json for the parts checked here. */
interface Compiled {
  dataGroups: { name: string; patterns: string[] }[];
  navigationUrls: { positive: boolean; regex: string }[];
}

/** Data groups and navigation rules compile without any asset files. */
const noFiles: Filesystem = {
  list: async () => [],
  read: async () => '',
  hash: async () => '',
  write: async () => undefined,
};

describe('ngsw-config.json', () => {
  let compiled: Compiled;

  beforeAll(async () => {
    const config = JSON.parse(readFileSync(resolve(__dirname, '..', 'ngsw-config.json'), 'utf8')) as Config;
    // Angular's own generator turns the globs into the regexes the worker tests URLs against.
    compiled = (await new Generator(noFiles, '/').process(config)) as unknown as Compiled;
  });

  it('caches no API response in any data group', () => {
    const urls = API_PATHS.flatMap(p => [p, ORIGIN + p]);
    const hits = compiled.dataGroups.flatMap(group =>
      group.patterns.flatMap(pattern => urls.filter(u => new RegExp(pattern).test(u)).map(u => `${group.name} caches ${u}`)),
    );
    expect(hits).toEqual([]);
  });

  it('still caches the runtime config', () => {
    const patterns = compiled.dataGroups.flatMap(g => g.patterns);
    expect(patterns.some(p => new RegExp(p).test('/assets/config/app-config.json'))).toBe(true);
  });

  it('never serves the app shell for a navigation to an API URL', () => {
    const include = compiled.navigationUrls.filter(n => n.positive).map(n => new RegExp(n.regex));
    const exclude = compiled.navigationUrls.filter(n => !n.positive).map(n => new RegExp(n.regex));
    const servedShell = (path: string) => include.some(r => r.test(path)) && !exclude.some(r => r.test(path));

    expect(API_PATHS.filter(servedShell)).toEqual([]);
    expect(servedShell('/events/507f1f77bcf86cd799439011')).toBe(true);
  });
});
