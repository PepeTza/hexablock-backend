/** Where the API runs; `production` turns off what only helps developers. */
export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

/** Configuration of the API, read once at start-up and already validated. */
export interface Environment {
  readonly databaseUrl: string;
  readonly port: number;
  readonly nodeEnv: NodeEnv;
  /** Signs and verifies the JWTs (RNF-10); never committed. */
  readonly jwtSecret: string;
  /**
   * Proxies in front of the API whose X-Forwarded-For entries are trusted.
   * `0` (the default) trusts none; Render sets `1` (D-10).
   */
  readonly trustProxyHops: number;
  /**
   * Browser origins allowed to call the API cross-origin (the admin panel).
   * Empty (the default) allows none.
   */
  readonly corsOrigins: readonly string[];
  /**
   * How long a query waits to open a database connection or to get one from
   * the pool before it fails (#130). Without it, `pg` waits forever.
   */
  readonly databaseConnectTimeoutMs: number;
}

const DEFAULT_PORT = 3000;
const MAX_PORT = 65535;
const POSTGRES_PROTOCOLS = ['postgresql:', 'postgres:'];
// 32 characters give HS256 a key of at least 256 bits. Source: IETF, RFC 7518
// "JSON Web Algorithms", §3.2: https://www.rfc-editor.org/rfc/rfc7518#section-3.2
const MIN_JWT_SECRET_LENGTH = 32;
// Render needs 1 hop (D-10). The cap is not a platform limit: it rejects a
// typo that would trust hops a client can fake.
const MAX_TRUST_PROXY_HOPS = 5;
const HTTP_PROTOCOLS = ['http:', 'https:'];
// Longer than the health probe's 2 s (`PrismaDatabaseProbe`), so `/health`
// still answers 503 before a query gives up (#130). The bounds reject a typo
// that would fail every query at once or hang a request for minutes.
export const DEFAULT_DATABASE_CONNECT_TIMEOUT_MS = 5000;
const MIN_DATABASE_CONNECT_TIMEOUT_MS = 1000;
const MAX_DATABASE_CONNECT_TIMEOUT_MS = 60_000;

/**
 * Turns the raw environment variables into a typed `Environment`.
 * Throws one error listing every problem, so the API never starts with a
 * missing or malformed variable.
 */
export function validateEnvironment(
  variables: Record<string, unknown>,
): Environment {
  const problems: string[] = [];

  const databaseUrl = readDatabaseUrl(variables.DATABASE_URL, problems);
  const port = readPort(variables.PORT, problems);
  const nodeEnv = readNodeEnv(variables.NODE_ENV, problems);
  const jwtSecret = readJwtSecret(variables.JWT_SECRET, problems);
  const trustProxyHops = readTrustProxyHops(
    variables.TRUST_PROXY_HOPS,
    problems,
  );
  const corsOrigins = readCorsOrigins(variables.CORS_ORIGINS, problems);
  const databaseConnectTimeoutMs = readDatabaseConnectTimeout(
    variables.DATABASE_CONNECT_TIMEOUT_MS,
    problems,
  );

  if (problems.length > 0) {
    throw new Error(`Invalid environment: ${problems.join('; ')}`);
  }
  return {
    databaseUrl,
    port,
    nodeEnv,
    jwtSecret,
    trustProxyHops,
    corsOrigins,
    databaseConnectTimeoutMs,
  };
}

/**
 * Reads `DATABASE_CONNECT_TIMEOUT_MS`, adding a problem when it is invalid.
 * Shared with the admin seed script, which builds its own connection.
 */
export function readDatabaseConnectTimeout(
  value: unknown,
  problems: string[],
): number {
  if (value === undefined || value === '') {
    return DEFAULT_DATABASE_CONNECT_TIMEOUT_MS;
  }
  // Only plain digits: Number() alone would accept ' ', '1e3' or '0x3e8'.
  const timeout =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (
    Number.isNaN(timeout) ||
    timeout < MIN_DATABASE_CONNECT_TIMEOUT_MS ||
    timeout > MAX_DATABASE_CONNECT_TIMEOUT_MS
  ) {
    problems.push(
      `DATABASE_CONNECT_TIMEOUT_MS must be an integer between ${MIN_DATABASE_CONNECT_TIMEOUT_MS} and ${MAX_DATABASE_CONNECT_TIMEOUT_MS}`,
    );
  }
  return timeout;
}

function readCorsOrigins(value: unknown, problems: string[]): string[] {
  if (value === undefined || value === '') {
    return [];
  }
  const origins =
    typeof value === 'string' ? value.split(',').map((o) => o.trim()) : [];
  if (origins.length === 0 || !origins.every(isOrigin)) {
    problems.push(
      'CORS_ORIGINS must be a comma list of http(s)://host[:port] origins',
    );
  }
  return origins;
}

/**
 * True for a bare origin such as `https://host:8080`: the form browsers send
 * in the Origin header, so no path, query or trailing slash, and never `*`.
 * Source: IETF, RFC 6454 "The Web Origin Concept", §7:
 * https://www.rfc-editor.org/rfc/rfc6454#section-7
 */
function isOrigin(value: string): boolean {
  if (!URL.canParse(value)) {
    return false;
  }
  const url = new URL(value);
  return HTTP_PROTOCOLS.includes(url.protocol) && url.origin === value;
}

function readTrustProxyHops(value: unknown, problems: string[]): number {
  if (value === undefined || value === '') {
    return 0;
  }
  // Only plain digits: Number() alone would accept ' ', '1.0' or '0x1'.
  const hops =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (Number.isNaN(hops) || hops > MAX_TRUST_PROXY_HOPS) {
    problems.push(
      `TRUST_PROXY_HOPS must be an integer between 0 and ${MAX_TRUST_PROXY_HOPS}`,
    );
  }
  return hops;
}

function readJwtSecret(value: unknown, problems: string[]): string {
  if (typeof value !== 'string' || value === '') {
    problems.push('JWT_SECRET is required');
    return '';
  }
  // Whitespace at the ends (spaces, tabs, newlines) adds no secrecy, so it
  // does not count toward the minimum: a secret of only spaces is rejected,
  // and so is one padded with them to reach 32 characters.
  if (value.trim().length < MIN_JWT_SECRET_LENGTH) {
    problems.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`,
    );
  }
  return value;
}

function readNodeEnv(value: unknown, problems: string[]): NodeEnv {
  if (value === undefined || value === '') {
    return 'development';
  }
  const nodeEnv = NODE_ENVS.find((candidate) => candidate === value);
  if (!nodeEnv) {
    problems.push(`NODE_ENV must be one of ${NODE_ENVS.join(', ')}`);
    return 'development';
  }
  return nodeEnv;
}

function readDatabaseUrl(value: unknown, problems: string[]): string {
  if (typeof value !== 'string' || value.trim() === '') {
    problems.push('DATABASE_URL is required');
    return '';
  }
  if (!isPostgresUrl(value)) {
    problems.push('DATABASE_URL must be a postgresql:// URL');
  }
  return value;
}

function isPostgresUrl(value: string): boolean {
  if (!URL.canParse(value)) {
    return false;
  }
  return POSTGRES_PROTOCOLS.includes(new URL(value).protocol);
}

function readPort(value: unknown, problems: string[]): number {
  if (value === undefined || value === '') {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
    problems.push(`PORT must be an integer between 1 and ${MAX_PORT}`);
  }
  return port;
}
