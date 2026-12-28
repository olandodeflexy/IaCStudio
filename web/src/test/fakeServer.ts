import { vi } from 'vitest';

export interface ServerRequest {
  method: string;
  path: string;
  body: any;
}

/**
 * Stands in for the Go server. It answers from the given routes, such as
 * "POST /api/import", and records every request. All other routes answer with
 * an empty list.
 */
export function startFakeServer(routes: Record<string, () => unknown>): ServerRequest[] {
  const requests: ServerRequest[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input, 'http://localhost');
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ method, path: pathname, body });

    const answer = routes[`${method} ${pathname}`]?.() ?? [];
    return answer instanceof Response
      ? answer
      : new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  vi.stubGlobal('WebSocket', class {
    close() {}
  });
  return requests;
}
