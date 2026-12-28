import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ImportResult } from '../api';
import { useImportWorkflow } from './useImportWorkflow';

function renderWorkflow() {
  return renderHook(() => useImportWorkflow({
    detectedTools: [],
    projectName: 'demo',
    catalogResources: [],
    resetNodes: vi.fn(),
    setEdges: vi.fn(),
    setTool: vi.fn(),
    setProjectId: vi.fn(),
    setProjectLayoutMeta: vi.fn(),
    setLayeredProject: vi.fn(),
    setActiveEnvironment: vi.fn(),
    setCanvasMode: vi.fn(),
    setChatMessages: vi.fn(),
    hasCreatedProject: { current: false },
    initialLoadDone: { current: false },
    showNotification: vi.fn(),
    showPersistentNotification: vi.fn(),
    clearNotification: vi.fn(),
  }));
}

describe('useImportWorkflow', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates the new project in the region of the imported one', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ name: 'demo', path: '/projects/demo', tool: 'terraform' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const preview: ImportResult = {
      tool: 'terraform',
      provider: 'aws',
      region: 'eu-west-1',
      files: [],
      resources: [{ id: 'aws_vpc.main', type: 'aws_vpc', name: 'main', properties: { cidr_block: '10.0.0.0/16' } }],
      edges: [],
      summary: 'Found 1 resources across 1 files (terraform, aws provider, eu-west-1)',
    };
    const { result } = renderWorkflow();

    await act(async () => {
      await result.current.handleImportToCanvas(preview);
    });

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/projects');
    expect(JSON.parse(request.body)).toEqual({ name: 'demo', tool: 'terraform', provider: 'aws', region: 'eu-west-1' });
  });
});
