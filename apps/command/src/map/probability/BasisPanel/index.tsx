import { TERRAIN_TYPES, TERRAIN_TYPE_LABELS, lpbCategory } from '@trace/domain';
import { PanelHead } from '../../../components/PanelHead';
import { PanelTabs } from '../../../components/PanelTabs';
import type { ProbabilityInfo } from '../info';
import { DirectionBasis } from './Direction';
import { Distance } from './Distance';
import { Terrain } from './Terrain';
import { Transition } from './Transition';
import { Update } from './Update';
import styles from './BasisPanel.module.css';

interface BasisPanelProps {
  info: ProbabilityInfo;
  onClose: () => void;
}

/** The details of the calculation, opened on demand (UC-C24): a short card of what went into the map. */
export function BasisPanel({ info, onClose }: BasisPanelProps) {
  const basis = info.basis?.basis;
  const terrainType = TERRAIN_TYPES.find((type) => type === basis?.terrainType);
  return (
    <section className={styles.panel} aria-label="פרטי החישוב">
      <PanelHead title="פרטי החישוב" onClose={onClose} />
      {!basis ? (
        <p className={styles.loading}>הפרטים נטענים…</p>
      ) : (
        <PanelTabs
          label="פרטי החישוב"
          tabs={[
            {
              id: 'distance',
              label: 'מרחק',
              content: (
                <>
                  <p className={styles.subject}>
                    {lpbCategory(basis.category)?.nameHe ?? basis.category}
                    {terrainType && ` · ${TERRAIN_TYPE_LABELS[terrainType]}`}
                  </p>
                  <Distance distance={basis.distance} />
                  <Transition basis={basis} />
                  <DirectionBasis direction={basis.direction} />
                  <Terrain terrain={basis.terrain} />
                </>
              ),
            },
            { id: 'update', label: 'עדכון ומקור', content: <Update info={info} basis={basis} /> },
          ]}
        />
      )}
    </section>
  );
}
