import { readPackageInfo } from './version.js';

const { name, version } = readPackageInfo();
console.log(`utshab ${name} v${version}`);
