import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FileEntry, ImportResult } from '../../api';
import { ImportWizardModal } from './ImportWizardModal';

// Keeps the state that the app normally holds for the dialog.
function ImportDialog() {
  const [listing, setListing] = useState<{ path: string; parent: string; entries: FileEntry[] }>({
    path: '/home/demo',
    parent: '/home',
    entries: [{ name: 'infra', path: '/home/demo/infra', is_dir: true, size: 0 }],
  });
  const [preview, setPreview] = useState<ImportResult | null>(null);

  return (
    <ImportWizardModal
      importTab="browse"
      onImportTabChange={vi.fn()}
      browsePath={listing.path}
      browseParent={listing.parent}
      browseEntries={listing.entries}
      onBrowseLoaded={(path, entries, parent) => setListing({ path, parent, entries })}
      importPreview={preview}
      onImportPreviewChange={setPreview}
      importLoading={false}
      onImportLoadingChange={vi.fn()}
      topologyDesc=""
      onTopologyDescChange={vi.fn()}
      topologyProvider="aws"
      onTopologyProviderChange={vi.fn()}
      visionImages={[]}
      onVisionImagesChange={vi.fn()}
      visionError={null}
      onVisionErrorChange={vi.fn()}
      catalogResources={[]}
      onGenerateTopology={vi.fn()}
      onImportToCanvas={vi.fn()}
      onClose={vi.fn()}
    />
  );
}

function serverAnswers(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  ));
}

describe('ImportWizardModal', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stays open when an empty folder is opened', async () => {
    serverAnswers({ path: '/home/demo/infra', parent: '/home/demo', entries: null });
    render(<ImportDialog />);

    fireEvent.click(screen.getByRole('button', { name: /infra/ }));

    expect(await screen.findByText('Empty directory')).toBeInTheDocument();
  });

  it('shows the preview of a project whose resources are not linked', async () => {
    serverAnswers({
      tool: 'terraform',
      provider: 'aws',
      files: [{ path: '/home/demo/main.tf', name: 'main.tf', type: 'terraform', size: 105 }],
      resources: [{ id: 'aws_s3_bucket.logs', type: 'aws_s3_bucket', name: 'logs', properties: { bucket: 'example-logs' } }],
      edges: null,
      summary: 'Found 1 resources across 1 files (terraform, aws provider)',
    });
    render(<ImportDialog />);

    fireEvent.click(screen.getByRole('button', { name: 'Import this folder' }));

    expect(await screen.findByRole('button', { name: 'Import to Canvas' })).toBeInTheDocument();
    expect(screen.queryByText(/connections detected/)).not.toBeInTheDocument();
  });
});
