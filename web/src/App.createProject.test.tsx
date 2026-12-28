import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { startFakeServer } from './test/fakeServer';

function createTerraformProject(name: string) {
  fireEvent.change(screen.getByLabelText('Project name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: /Terraform/ }));
}

describe('creating a project', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // It used to open an empty canvas under the taken name and save that over
  // the existing project two seconds later.
  it('leaves the existing project alone when the name is taken', async () => {
    const requests = startFakeServer({
      'POST /api/projects': () => new Response('project already exists\n', { status: 409 }),
    });
    render(<App />);

    createTerraformProject('shop');

    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(requests.filter(request => request.path.startsWith('/api/projects/shop'))).toEqual([]);
    expect(screen.getByText(/project already exists/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import Existing Project' })).toBeInTheDocument();
  });

  it('opens the workspace when the name is free', async () => {
    startFakeServer({
      'POST /api/projects': () => ({ name: 'shop', path: '/projects/shop', tool: 'terraform' }),
    });
    render(<App />);

    createTerraformProject('shop');

    expect(await screen.findByRole('button', { name: 'Back to projects' })).toBeInTheDocument();
  });

  it('still opens the workspace when the server cannot be reached', async () => {
    startFakeServer({
      'POST /api/projects': () => { throw new TypeError('Failed to fetch'); },
    });
    render(<App />);

    createTerraformProject('shop');

    expect(await screen.findByRole('button', { name: 'Back to projects' })).toBeInTheDocument();
  });
});
