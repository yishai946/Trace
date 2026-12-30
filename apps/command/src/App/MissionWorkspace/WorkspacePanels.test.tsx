import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkspacePanels } from './WorkspacePanels';

describe('WorkspacePanels', () => {
  it('shows the calculation card alone in the slot, over a selected area and the summary', () => {
    const props: Parameters<typeof WorkspacePanels>[0] = Object.assign(Object.create(null), {
      basisCard: <p>פרטי החישוב</p>,
      summary: <p>סיכום המסע</p>,
      polygon: { selected: { id: 'polygon-1' }, edit: null },
      proposals: {},
    });
    const { container } = render(<WorkspacePanels {...props} />);
    expect(container).toHaveTextContent(/^פרטי החישוב$/);
    expect(screen.queryByText('סיכום המסע')).toBeNull();
  });
});
