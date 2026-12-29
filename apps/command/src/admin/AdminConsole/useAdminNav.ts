import { goBack, navigate, openScreen, usePathname } from '../../navigation/location';

/** The admin's screens. Each is a tab of the bar; more are added with the screens that need them. */
export const VIEWS = [
  { id: 'missions', label: 'מסעות', path: '/' },
  { id: 'map', label: 'מפה', path: '/map' },
  { id: 'stats', label: 'סטטיסטיקות', path: '/stats' },
  { id: 'commanders', label: 'מנהלי מסע', path: '/commanders' },
] as const;
export type ViewId = (typeof VIEWS)[number]['id'];

const NEW_MISSION = '/missions/new';

/** Which of the admin's screens the address names; a new mission opens over the missions list. */
export function useAdminNav() {
  const pathname = usePathname();
  return {
    view: VIEWS.find((item) => item.path === pathname)?.id ?? 'missions',
    creating: pathname === NEW_MISSION,
    openView: (id: ViewId) => openScreen(VIEWS.find((item) => item.id === id)?.path ?? '/'),
    openCreate: () => navigate(NEW_MISSION),
    closeCreate: () => goBack('/'),
  };
}
