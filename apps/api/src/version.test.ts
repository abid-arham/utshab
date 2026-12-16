import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readPackageInfo } from './version.js';

function packageJsonAt(contents: string): URL {
  const file = join(mkdtempSync(join(tmpdir(), 'utshab-')), 'package.json');
  writeFileSync(file, contents);
  return pathToFileURL(file);
}

describe('readPackageInfo', () => {
  it('reads the API package by default', () => {
    expect(readPackageInfo()).toEqual({ name: 'api', version: expect.any(String) as string });
  });

  it('returns name and version from a valid package.json', () => {
    const url = packageJsonAt(JSON.stringify({ name: 'x', version: '1.2.3', private: true }));
    expect(readPackageInfo(url)).toEqual({ name: 'x', version: '1.2.3' });
  });

  it.each([
    ['missing version', { name: 'x' }],
    ['non-string version', { name: 'x', version: 1 }],
    ['not an object', 'just a string'],
  ])('throws on %s', (_case, contents) => {
    expect(() => readPackageInfo(packageJsonAt(JSON.stringify(contents)))).toThrow(
      /Invalid package.json/,
    );
  });
});
