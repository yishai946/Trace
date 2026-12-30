import type { ReactNode } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import styles from './PanelTabs.module.css';

export interface PanelTab {
  id: string;
  label: ReactNode;
  content: ReactNode;
  /** Stays mounted while another tab is open, so work on its way is not forgotten. */
  keepMounted?: boolean;
}

interface PanelTabsProps {
  /** Names the list of tabs for a screen reader. */
  label: string;
  tabs: PanelTab[];
  /** Set together with `onSelect` by a panel that changes tabs itself; otherwise the first tab starts open. */
  selected?: string;
  onSelect?: (id: string) => void;
}

/** The tabs of a map panel: one part of its details at a time, so the panel stays short. */
export function PanelTabs({ label, tabs, selected, onSelect }: PanelTabsProps) {
  return (
    <Tabs
      className={styles.tabs}
      selectedKey={selected}
      onSelectionChange={onSelect && ((key) => onSelect(String(key)))}
    >
      <TabList className={styles.list} aria-label={label}>
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id} className={styles.tab}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
      {tabs.map((tab) => (
        <TabPanel key={tab.id} id={tab.id} className={styles.body} shouldForceMount={tab.keepMounted}>
          {tab.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}
