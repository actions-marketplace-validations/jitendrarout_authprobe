import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tokenFromEnv, type TokenSpec } from './tokens.js';

/** One way of obtaining a token, expressed with env-var NAMES (secrets never live in the config file). */
export interface RawTokenSpec {
  url?: string;                 // token endpoint; falls back to the environment's main token url
  grant?: 'client_credentials' | 'password';
  clientIdEnv?: string; clientSecretEnv?: string;
  usernameEnv?: string; passwordEnv?: string;
  scope?: string; audience?: string;
  clientAuth?: 'basic' | 'body' | 'jwt';
  clientId?: string; clientSecret?: string; username?: string; password?: string; // direct values (visible in shell history; prefer the *Env names)
  tokenEnv?: string;            // alternatively: a ready token in this env var
}
export interface EnvConfig {
  baseUrl?: string; allowHost?: string; production?: boolean;
  token?: RawTokenSpec; lowPrivToken?: RawTokenSpec; unlistedToken?: RawTokenSpec; otherUserToken?: RawTokenSpec;
  expiredTokenEnv?: string; openapi?: string; public?: string[]; restricted?: string[];
}
export interface ConfigFile { environments?: Record<string, EnvConfig> }

export function loadConfig(path: string | undefined): { file?: string; config: ConfigFile } {
  const file = path ?? (existsSync(resolve('authprobe.config.json')) ? resolve('authprobe.config.json') : undefined);
  if (!file) return { config: {} };
  try { return { file, config: JSON.parse(readFileSync(file, 'utf8')) as ConfigFile }; }
  catch (e) { throw new Error(`cannot read config ${file}: ${(e as Error).message}`); }
}

export function selectEnv(config: ConfigFile, name: string): EnvConfig {
  const e = config.environments?.[name];
  if (!e) throw new Error(`environment "${name}" not found in config (have: ${Object.keys(config.environments ?? {}).join(', ') || 'none'})`);
  return e;
}

export const isProduction = (name: string | undefined, env: EnvConfig | undefined): boolean => env?.production ?? (!!name && /^prod/i.test(name));

/** Resolves a raw spec to either a ready token (from env) or a TokenSpec to send to the token endpoint. */
export function resolveToken(label: string, raw: RawTokenSpec | undefined, defaultUrl: string | undefined): { token?: string; spec?: TokenSpec } {
  if (!raw) return {};
  const need = (n: string | undefined, what: string): string => {
    if (!n) throw new Error(`${label}: ${what} env var name is not configured`);
    const v = tokenFromEnv(n); if (!v) throw new Error(`${label}: env var ${n} is empty or not set`); return v;
  };
  if (raw.tokenEnv) { const t = tokenFromEnv(raw.tokenEnv); if (t) return { token: t }; if (!raw.url && !defaultUrl) throw new Error(`${label}: env var ${raw.tokenEnv} is empty or not set`); }
  const url = raw.url ?? defaultUrl;
  if (!url) throw new Error(`${label}: no token url (set "url" or --oauth-token-url)`);
  const grant = raw.grant ?? 'client_credentials';
  const spec: TokenSpec = { url, grant, scope: raw.scope, audience: raw.audience, clientAuth: raw.clientAuth };
  spec.clientId = raw.clientId ?? (raw.clientIdEnv ? need(raw.clientIdEnv, 'client id') : undefined);
  spec.clientSecret = raw.clientSecret ?? (raw.clientSecretEnv ? need(raw.clientSecretEnv, 'client secret') : undefined);
  if (grant === 'password') { spec.username = raw.username ?? need(raw.usernameEnv, 'username'); spec.password = raw.password ?? need(raw.passwordEnv, 'password'); }
  else if (!spec.clientId || !spec.clientSecret) throw new Error(`${label}: a client id and secret are required for client_credentials (--client-id/--client-secret or the *-env flags)`);
  return { spec };
}
