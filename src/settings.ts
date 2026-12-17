import { existsSync, readFileSync } from 'node:fs';

/**
 * Settings that sit below the command line: a JSON file of long option names (default ./.authproberc.json or --rc) and AUTHPROBE_* environment
 * variables. Precedence: command line > environment > file. Only option names that exist are accepted, and a raw secret is refused:
 * credentials stay in environment variables named by the *-env options.
 */
export type OptionTypes = Record<string, { type: string; multiple?: boolean }>;
const SECRETISH = /(secret|password|passwd|api[-_]?key)$|^token$|^(refresh|id|access)-token$/i;

export function envName(opt: string): string { return 'AUTHPROBE_' + opt.toUpperCase().replace(/-/g, '_'); }

function arrayFor(opt: string, val: unknown, types: OptionTypes, src: string): string[] {
  const t = types[opt];
  if (!t) throw new Error(`${src}: unknown option "${opt}"`);
  if (SECRETISH.test(opt) && !opt.endsWith('-env')) throw new Error(`${src}: "${opt}" would hold a secret; put the secret in an environment variable and name it with the matching *-env option`);
  if (t.type === 'boolean') { if (typeof val !== 'boolean' && val !== 'true' && val !== 'false' && val !== '1' && val !== '0') throw new Error(`${src}: "${opt}" must be true or false`); return (val === true || val === 'true' || val === '1') ? [`--${opt}`] : []; }
  const vals = Array.isArray(val) ? val : [val];
  if (vals.some((x) => typeof x === 'object' && x !== null)) throw new Error(`${src}: "${opt}" must be a string, number or list of them`);
  if (vals.length > 1 && !t.multiple) throw new Error(`${src}: "${opt}" takes a single value`);
  return vals.flatMap((x) => [`--${opt}`, String(x)]);
}

/** Returns extra argv (to be placed BEFORE the real arguments, so the command line wins) and a note per source used. */
export function settingsArgv(argv: string[], types: OptionTypes, env: NodeJS.ProcessEnv, rcPath?: string): { args: string[]; notes: string[] } {
  const given = (o: string) => argv.some((a) => a === `--${o}` || a.startsWith(`--${o}=`));
  const notes: string[] = [];
  const out: string[] = [];
  const file = rcPath ?? (existsSync('.authproberc.json') ? '.authproberc.json' : undefined);
  const claimed = new Set<string>();
  // environment first (higher than the file), then the file for what is still free
  for (const opt of Object.keys(types)) {
    const val = env[envName(opt)];
    if (val === undefined || val === '' || given(opt) || opt === 'help' || opt === 'version') continue;
    out.push(...arrayFor(opt, val, types, envName(opt))); claimed.add(opt);
  }
  if (claimed.size) notes.push(`${claimed.size} setting(s) from AUTHPROBE_* environment variables`);
  if (file) {
    let raw: unknown;
    try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${file}: expected a JSON object of option names`);
    let n = 0;
    for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
      const opt = k.replace(/^--/, '');
      if (opt.startsWith('_') || opt === 'comment') continue;
      if (val === null) continue;
      const a = arrayFor(opt, val, types, file);
      if (given(opt) || claimed.has(opt)) continue;
      out.push(...a); n++;
    }
    if (n) notes.push(`${n} setting(s) from ${file}`);
  }
  return { args: out, notes };
}

export const INIT_TEMPLATE = {
  comment: 'authprobe settings. Command-line flags and AUTHPROBE_* environment variables override these. Never put a token here; name the environment variable that holds it.',
  'base-url': 'http://localhost:3000',
  repo: '.',
  'token-env': 'AUTHPROBE_TOKEN',
  'no-mutating': true,
  'fail-on': 'high',
  out: 'authprobe-report',
  format: 'json,html',
};
