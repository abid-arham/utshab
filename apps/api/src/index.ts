import { ConfigError, loadConfig } from './config.js';
import { readPackageInfo } from './version.js';

const { name, version } = readPackageInfo();

try {
  const config = loadConfig();
  console.log(`utshab ${name} v${version} (${config.nodeEnv}, port ${String(config.port)})`);
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`utshab ${name} v${version} refused to start.\n${error.message}`);
    console.error('Copy .env.example to .env, or set these variables in the environment.');
    process.exit(1);
  }
  throw error;
}
