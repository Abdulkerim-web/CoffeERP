export function normalizeOrigin(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api\/v1$/i, '')
    .replace(/\/api$/i, '');
}

export function isValidHttpOrigin(origin: string): boolean {
  return /^https?:\/\/[^/\s]+$/i.test(origin);
}

export function isLoopbackOrEmulatorHost(host?: string | null): boolean {
  if (!host) return false;
  const h = host.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '[::1]' ||
    h === '0.0.0.0' ||
    h === '10.0.2.2'
  );
}

export function isLoopbackOrEmulatorOrigin(origin: string): boolean {
  const host = extractAuthorityHost(origin);
  return isLoopbackOrEmulatorHost(host);
}

function extractAuthorityHost(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/:?#\s]+)(?::\d+)?/i);
  return match?.[1] ?? null;
}

/**
 * Extracts a reachable LAN IP/hostname for the backend from a Metro bundle URL,
 * Expo Go debuggerHost, or manifest hostUri. Skips loopback/emulator hosts and
 * Expo tunnel domains (*.exp.direct, ngrok), which only proxy Metro port 8081.
 */
export function extractLanHostFromCandidate(candidate?: string | null): string | null {
  const host = extractAuthorityHost(candidate);
  if (!host) return null;
  if (isLoopbackOrEmulatorHost(host)) return null;
  const lower = host.toLowerCase();
  if (
    lower.endsWith('.exp.direct') ||
    lower.endsWith('.ngrok.io') ||
    lower.endsWith('.ngrok-free.app') ||
    lower.endsWith('.ngrok-free.dev')
  ) {
    return null;
  }
  return host;
}

export function resolveMetroBackendOrigin(
  candidates: Array<string | null | undefined>,
  backendPort = 3000,
): string | null {
  for (const candidate of candidates) {
    const host = extractLanHostFromCandidate(candidate);
    if (host) {
      return `http://${host}:${backendPort}`;
    }
  }
  return null;
}

