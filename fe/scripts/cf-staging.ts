import fs from 'node:fs';
import path from 'node:path';

type CommandAction = 'build' | 'preview' | 'deploy' | 'secrets';

const FE_ROOT = path.resolve(import.meta.dir, '..');
const ENV_STAGING_PATH = path.join(FE_ROOT, '.env.staging');
const LOCAL_DEV_ENV_PATH = path.join(FE_ROOT, '.env');

const DEPLOY_ONLY_KEYS = new Set(['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']);

const WORKER_SECRET_KEYS = [
  'AUTH_SECRET_KEY',
  'NEXT_INTERNAL_API_SECRET',
  'NEXT_CLOUDFLARE_ACCOUNT_ID',
  'NEXT_ACCESS_KEY_ID',
  'NEXT_SECRET_ACCESS_KEY',
] as const;

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `File ${path.relative(FE_ROOT, filePath)} tidak ditemukan. Salin dari .env.staging.example terlebih dahulu.`,
    );
  }

  const parsed: Record<string, string> = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
  }

  return parsed;
}

function buildAppEnv(stagingEnv: Record<string, string>): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !DEPLOY_ONLY_KEYS.has(k)) {
      merged[k] = v;
    }
  }
  for (const [k, v] of Object.entries(stagingEnv)) {
    if (!DEPLOY_ONLY_KEYS.has(k) && v !== '') {
      merged[k] = v;
    }
  }

  // Isolasi eksplisit: jangan pernah meneruskan deploy token ke proses build Next.js / OpenNext
  merged.CLOUDFLARE_BUILD = 'true';
  merged.NODE_ENV = 'production';
  merged.NEXT_PUBLIC_APP_ENV = merged.NEXT_PUBLIC_APP_ENV || 'staging';
  merged.NEXT_PUBLIC_IMAGE_UNOPTIMIZED = 'true';
  return merged;
}

function buildDeployEnv(stagingEnv: Record<string, string>): Record<string, string> {
  const token = process.env.CLOUDFLARE_API_TOKEN || stagingEnv.CLOUDFLARE_API_TOKEN || '';
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || stagingEnv.CLOUDFLARE_ACCOUNT_ID || '';

  if (!token || token === 'value' || token.startsWith('your_')) {
    throw new Error(
      'CLOUDFLARE_API_TOKEN belum diisi pada fe/.env.staging (masih kosong atau placeholder "value").',
    );
  }
  if (!accountId || accountId.startsWith('your_')) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID belum diisi pada fe/.env.staging.');
  }

  const merged: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) merged[k] = v;
  }
  merged.CLOUDFLARE_API_TOKEN = token;
  merged.CLOUDFLARE_ACCOUNT_ID = accountId;
  return merged;
}

function runCommand(cmd: string[], env: Record<string, string>, stdinText?: string): void {
  const proc = Bun.spawnSync(cmd, {
    cwd: FE_ROOT,
    env,
    stdin: stdinText ? Buffer.from(stdinText, 'utf8') : 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  });

  if (proc.exitCode !== 0) {
    process.exit(proc.exitCode || 1);
  }
}

function runBuild(stagingEnv: Record<string, string>): void {
  if (fs.existsSync(LOCAL_DEV_ENV_PATH)) {
    console.warn(
      '[cf-staging] Catatan: fe/.env lokal terdeteksi. Pastikan secrets runtime staging disinkronkan via `bun run cf:secrets:staging` atau deploy lewat GitHub Actions.',
    );
  }

  const appEnv = buildAppEnv(stagingEnv);
  console.log('[cf-staging] 1/3 Bundling panduan MDX untuk Cloudflare Workers...');
  runCommand(['bun', 'run', 'scripts/generate-docs-bundle.ts'], appEnv);

  console.log('[cf-staging] 2/3 Building Next.js (webpack mode untuk ukuran bundle < 3 MiB)...');
  runCommand(['bun', '--bun', 'next', 'build', '--webpack'], appEnv);

  console.log('[cf-staging] 3/3 Menjalankan opennextjs-cloudflare build --skipNextBuild...');
  runCommand(['bunx', 'opennextjs-cloudflare', 'build', '--skipNextBuild'], appEnv);
}

function main() {
  const action = process.argv[2] as CommandAction | undefined;
  if (!action || !['build', 'preview', 'deploy', 'secrets'].includes(action)) {
    console.error('Usage: bun run scripts/cf-staging.ts <build|preview|deploy|secrets>');
    process.exit(1);
  }

  const stagingEnv = parseEnvFile(ENV_STAGING_PATH);

  if (action === 'build') {
    runBuild(stagingEnv);
    return;
  }

  if (action === 'preview') {
    runBuild(stagingEnv);
    const appEnv = buildAppEnv(stagingEnv);
    console.log('[cf-staging] Menjalankan preview lokal di runtime Cloudflare Workers...');
    runCommand(['bunx', 'opennextjs-cloudflare', 'preview'], appEnv);
    return;
  }

  if (action === 'deploy') {
    const deployEnv = buildDeployEnv(stagingEnv);
    runBuild(stagingEnv);
    console.log('[cf-staging] Deploying Worker simad-fe-staging ke Cloudflare Workers...');
    runCommand(['bunx', 'opennextjs-cloudflare', 'deploy'], deployEnv);
    return;
  }

  if (action === 'secrets') {
    const deployEnv = buildDeployEnv(stagingEnv);
    const payload: Record<string, string> = {};
    for (const key of WORKER_SECRET_KEYS) {
      const value = process.env[key] || stagingEnv[key];
      if (value && !value.startsWith('your_')) {
        payload[key] = value;
      }
    }

    const secretNames = Object.keys(payload);
    if (secretNames.length === 0) {
      throw new Error('Tidak ada server secret valid yang siap disinkronkan dari fe/.env.staging.');
    }

    console.log(
      `[cf-staging] Menyinkronkan ${secretNames.length} Worker secrets: ${secretNames.join(', ')}`,
    );
    runCommand(['bunx', 'wrangler', 'secret', 'bulk'], deployEnv, JSON.stringify(payload));
  }
}

main();
