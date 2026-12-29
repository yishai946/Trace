import { useState } from 'react';
import type { ProbabilityInfo } from '../../map/probability';
import { BasisSlot } from './BasisSlot';
import { isProposalOpen } from './ProposalPanel';
import type { AreaProposals } from './useAreaProposals';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSightingPanel } from './useSightingPanel';
import type { useSlotSelection } from './useSlotSelection';

interface BasisCardInput {
  polygon: Pick<ReturnType<typeof usePolygonEdit>, 'selectedId' | 'edit'>;
  searcherId: string | null;
  sighting: Pick<ReturnType<typeof useSightingPanel>, 'open' | 'close'>;
  proposals: AreaProposals;
  slot: Pick<ReturnType<typeof useSlotSelection>, 'selectPolygon'>;
  info: ProbabilityInfo;
}

/**
 * The details of the calculation (UC-C24) in the end-side slot, one panel at a time: opening them closes what was there,
 * and anything that opens there afterwards closes them. A proposal of areas waits behind them with its draft.
 */
export function useBasisCard({ polygon, searcherId, sighting, proposals, slot, info }: BasisCardInput) {
  const [open, setOpen] = useState(false);
  /** One value for each thing that can hold the slot, empty while it is closed. */
  const occupants = [polygon.selectedId, searcherId, sighting.open && 'lkp', isProposalOpen(proposals) && 'split'];
  const [seen, setSeen] = useState(occupants);
  if (occupants.some((occupant, i) => occupant !== seen[i])) {
    setSeen(occupants);
    if (occupants.some((occupant, i) => occupant && occupant !== seen[i])) setOpen(false);
  }
  const close = () => setOpen(false);
  return {
    card: open && info.hasMap && <BasisSlot info={info} onClose={close} />,
    show: () => {
      // A boundary being edited keeps its polygon: the card shows beside its bar.
      if (!polygon.edit) {
        slot.selectPolygon(null);
        sighting.close();
      }
      setOpen(true);
    },
    /** The split, which may already count as open behind the card. */
    division: {
      ...proposals.division,
      start: () => {
        close();
        proposals.division.start();
      },
    },
  };
}
