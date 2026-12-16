import { readFileSync } from 'node:fs';

export interface PackageInfo {
  name: string;
  version: string;
}

/** Reads the API package's name and version from its package.json. */
export function readPackageInfo(
  packageJsonUrl: URL = new URL('../package.json', import.meta.url),
): PackageInfo {
  const parsed: unknown = JSON.parse(readFileSync(packageJsonUrl, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('name' in parsed) ||
    !('version' in parsed) ||
    typeof parsed.name !== 'string' ||
    typeof parsed.version !== 'string'
  ) {
    throw new Error(`Invalid package.json at ${packageJsonUrl.href}`);
  }
  return { name: parsed.name, version: parsed.version };
}
