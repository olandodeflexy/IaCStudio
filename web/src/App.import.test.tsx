import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { startFakeServer, type ServerRequest } from './test/fakeServer';

const routes = {
  'GET /api/browse': () => ({ path: '/home/demo/infra', parent: '/home/demo', entries: [] }),
  'GET /api/catalog': () => ({ resources: [] }),
  'POST /api/projects': () => ({ name: 'demo', path: '/projects/demo', tool: 'terraform' }),
  'POST /api/import': () => ({
    tool: 'terraform',
    provider: 'aws',
    files: [],
    resources: [{ id: 'aws_vpc.main', type: 'aws_vpc', name: 'main', properties: { cidr_block: '10.0.0.0/16' } }],
    edges: [],
    summary: 'Found 1 resources across 1 files (terraform, aws provider)',
  }),
};

async function importAs(name: string) {
  // Wait for the start page first: the workspace has a project name field too.
  const importButton = await screen.findByRole('button', { name: 'Import Existing Project' });
  fireEvent.change(screen.getByLabelText('Project name'), { target: { value: name } });
  fireEvent.click(importButton);
  await act(async () => { await vi.advanceTimersByTimeAsync(50); });
  fireEvent.click(screen.getByRole('button', { name: 'Import this folder' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Import to Canvas' }));
  await screen.findByRole('button', { name: 'Back to projects' });
}

// Each project that was written, with its number of resources. Writing the same
// thing twice is fine.
function writtenToDisk(requests: ServerRequest[]) {
  const writes = requests
    .filter(request => request.path.endsWith('/sync'))
    .map(request => `${request.path}: ${request.body.resources.length}`);
  return [...new Set(writes)];
}

describe('importing projects', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes every imported project to disk, not only the first', async () => {
    const requests = startFakeServer(routes);
    render(<App />);

    for (const name of ['first', 'second']) {
      await importAs(name);
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      fireEvent.click(screen.getByRole('button', { name: 'Back to projects' }));
    }

    expect(writtenToDisk(requests)).toEqual(['/api/projects/first/sync: 1', '/api/projects/second/sync: 1']);
  });

  it('writes an import that is closed right away', async () => {
    const requests = startFakeServer(routes);
    render(<App />);

    await importAs('first');
    fireEvent.click(screen.getByRole('button', { name: 'Back to projects' }));
    await importAs('second');
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });

    expect(writtenToDisk(requests)).toEqual(['/api/projects/first/sync: 1', '/api/projects/second/sync: 1']);
  });
});
