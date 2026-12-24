import fs from 'node:fs';
import path from 'node:path';

type CommandAction = 'dry-run' | 'dev' | 'deploy' | 'secrets';

const BE_ROOT = path.resolve(import.meta.dir, '..');
const ENV_STAGING_PATH = path.join(BE_ROOT, '.env.staging');

const WORKER_SECRET_KEYS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'INTERNAL_API_SECRET',
  'CRON_SECRET',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'VAPID_SUBJECT',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_CALENDER_API',
  'RESEND_API_KEY',
  'RESEND_FROM_EMAIL',
  'CLOUDFLARE_ACCOUNT_ID',
  'R2_ACCOUNT_ID',
  'PUBLIC_R2_URL',
  'ACCESS_KEY_ID',
  'SECRET_ACCESS_KEY',
] as const;

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `File ${path.relative(BE_ROOT, filePath)} tidak ditemukan. Salin dari .env.staging.example terlebih dahulu.`,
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

function buildBaseEnv(): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) merged[k] = v;
  }
  return merged;
}

function buildDeployEnv(stagingEnv: Record<string, string>): Record<string, string> {
  const token = process.env.CLOUDFLARE_API_TOKEN || stagingEnv.CLOUDFLARE_API_TOKEN || '';
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || stagingEnv.CLOUDFLARE_ACCOUNT_ID || '';

  if (!token || token === 'value' || token.startsWith('your_')) {
    throw new Error(
      'CLOUDFLARE_API_TOKEN belum diisi pada be/.env.staging (masih kosong atau placeholder "value").',
    );
  }
  if (!accountId || accountId.startsWith('your_')) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID belum diisi pada be/.env.staging.');
  }

  const merged = buildBaseEnv();
  merged.CLOUDFLARE_API_TOKEN = token;
  merged.CLOUDFLARE_ACCOUNT_ID = accountId;
  return merged;
}

function runCommand(cmd: string[], env: Record<string, string>, stdinText?: string): void {
  const proc = Bun.spawnSync(cmd, {
    cwd: BE_ROOT,
    env,
    stdin: stdinText ? Buffer.from(stdinText, 'utf8') : 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  });

  if (proc.exitCode !== 0) {
    process.exit(proc.exitCode || 1);
  }
}

function generateWorkerPrisma(baseEnv: Record<string, string>): void {
  console.log('[be:cf-staging] Generating Prisma 7 workerd client (workerClient)...');
  runCommand(['bunx', 'prisma', 'generate', '--generator', 'workerClient'], baseEnv);
}

function main() {
  const action = process.argv[2] as CommandAction | undefined;
  if (!action || !['dry-run', 'dev', 'deploy', 'secrets'].includes(action)) {
    console.error('Usage: bun run scripts/cf-staging.ts <dry-run|dev|deploy|secrets>');
    process.exit(1);
  }

  const baseEnv = buildBaseEnv();

  if (action === 'dry-run') {
    generateWorkerPrisma(baseEnv);
    const { CLOUDFLARE_API_TOKEN: _omittedToken, ...cleanEnv } = baseEnv;
    console.log('[be:cf-staging] Menjalankan wrangler deploy --dry-run...');
    runCommand(
      ['bunx', 'wrangler', 'deploy', '--dry-run', '--outdir', '.wrangler/dryrun'],
      cleanEnv,
    );
    return;
  }

  const stagingEnv = parseEnvFile(ENV_STAGING_PATH);

  if (action === 'dev') {
    generateWorkerPrisma(baseEnv);
    const devVarsPath = path.join(BE_ROOT, '.dev.vars');
    const lines: string[] = [];
    for (const key of WORKER_SECRET_KEYS) {
      const value = process.env[key] || stagingEnv[key];
      if (value) lines.push(`${key}=${value}`);
    }
    fs.writeFileSync(devVarsPath, `${lines.join('\n')}\n`, 'utf8');
    console.log('[be:cf-staging] Menjalankan wrangler dev lokal (workerd)...');
    runCommand(['bunx', 'wrangler', 'dev', '--local'], baseEnv);
    return;
  }

  if (action === 'deploy') {
    const deployEnv = buildDeployEnv(stagingEnv);
    generateWorkerPrisma(baseEnv);
    console.log('[be:cf-staging] Deploying Worker simad-be-staging ke Cloudflare Workers...');
    runCommand(['bunx', 'wrangler', 'deploy'], deployEnv);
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
      throw new Error(
        'Tidak ada secret runtime valid yang siap disinkronkan dari be/.env.staging.',
      );
    }

    console.log(
      `[be:cf-staging] Menyinkronkan ${secretNames.length} Worker secrets: ${secretNames.join(', ')}`,
    );
    runCommand(['bunx', 'wrangler', 'secret', 'bulk'], deployEnv, JSON.stringify(payload));
  }
}

main();
