import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Button, Popover } from 'react-aria-components';
import { countOf } from '../../plural';
import styles from './MissionNav.module.css';
import { groupIcons } from './icons';
import { NavIcon } from './NavIcon';
import type { NavGroupEntry } from './entries';
import type { Flyout } from './useFlyout';

interface NavGroupProps {
  group: NavGroupEntry;
  /** The group holds the open view. */
  current: boolean;
  count: { total: number; unknown: boolean };
  collapsed: boolean;
  /** Set while this group's submenu shows. */
  open: Flyout | null;
  onHover: () => void;
  onPress: (fromKeyboard: boolean) => void;
  /** The arrow toward the submenu: open it and move into it. */
  onEnter: () => void;
  onClose: () => void;
  /** The links of the group. */
  children: ReactNode;
}

/** What a screen reader hears for the row; the label alone when there is nothing to say. */
function groupName(label: string, { total, unknown }: NavGroupProps['count'], collapsed: boolean) {
  if (unknown) return `${label}, המצב לא ידוע`;
  if (total > 0) return `${label}, ${countOf(total, 'אחד חדש', 'חדשים')}`;
  return collapsed ? label : undefined;
}

/**
 * One row of the short navigation that holds several screens: hover, press or the keyboard open them beside it (to the
 * left, the navigation being on the right).
 */
export function NavGroup(props: NavGroupProps) {
  const { group, current, count, collapsed, open, onHover, onPress, onEnter, onClose, children } = props;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open?.focus) panelRef.current?.querySelector<HTMLElement>('[role="link"]')?.focus();
  }, [open?.focus]);

  const leave = () => {
    onClose();
    triggerRef.current?.focus();
  };
  // Tab past the last link is not prevented: focus is back on the row, so the browser carries on to the next one.
  // Shift+Tab past the first stops on the row.
  const onPanelKey = (event: KeyboardEvent) => {
    const links = [...(panelRef.current?.querySelectorAll('[role="link"]') ?? [])];
    const edge = event.shiftKey ? links[0] : links.at(-1);
    const leaving =
      (event.key === 'Tab' && event.target === edge) || event.key === 'Escape' || event.key === 'ArrowRight';
    if (!leaving) return;
    if (event.key === 'Tab' && event.shiftKey) event.preventDefault();
    leave();
  };

  return (
    <>
      <Button
        ref={triggerRef}
        className={styles.item}
        data-nav-group={group.id}
        aria-current={current ? 'true' : undefined}
        aria-expanded={!!open}
        aria-label={groupName(group.label, count, collapsed)}
        onHoverStart={(event) => event.pointerType === 'mouse' && onHover()}
        onPress={(event) => onPress(event.pointerType === 'keyboard' || event.pointerType === 'virtual')}
        onKeyDown={(event) => event.key === 'ArrowLeft' && onEnter()}
      >
        <NavIcon>{groupIcons[group.id]}</NavIcon>
        <span className={styles.text}>{group.label}</span>
        {(count.total > 0 || count.unknown) && (
          <span className={styles.count}>{count.unknown ? '?' : count.total}</span>
        )}
        <span className={styles.chevron} aria-hidden="true">
          <NavIcon>
            <path d="M15 6l-6 6 6 6" />
          </NavIcon>
        </span>
      </Button>
      <Popover
        triggerRef={triggerRef}
        isOpen={!!open}
        onOpenChange={(isOpen) => !isOpen && onClose()}
        isNonModal
        placement="left top"
        offset={12}
        className={styles.flyout}
      >
        {/* Not a dialog: one would take the focus as it opens, also when only the pointer passed over the row. */}
        <div
          ref={panelRef}
          role="group"
          data-nav-panel={group.id}
          aria-label={group.label}
          className={styles.panelBody}
          onKeyDown={onPanelKey}
        >
          {collapsed && <div className={styles.label}>{group.label}</div>}
          {children}
        </div>
      </Popover>
    </>
  );
}
