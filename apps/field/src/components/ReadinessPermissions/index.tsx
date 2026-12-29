import { spacing, typography } from '@trace/design';
import { startSearchBlockers } from '@trace/domain';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { useOfflinePackage } from '../../offline/useOfflinePackage';
import type { FieldPermissions } from '../../permissions/devicePermissions';
import { usePermissions } from '../../permissions/usePermissions';
import { useTheme } from '../../theme';
import { PackageRow } from './PackageRow';
import { PermissionRows } from './PermissionRows';

const BLOCKED = '"התחל חיפוש" חסום עד שיושלמו כל הפריטים שאינם רשות.';

/** How many of the four lines are done: the package, location, notifications and the camera. */
function countDone(packageSaved: boolean, { location, backgroundLocation, push, camera }: FieldPermissions) {
  const located = location === 'granted' && backgroundLocation === 'granted';
  return [packageSaved, located, push === 'granted', camera === 'granted'].filter(Boolean).length;
}

/**
 * "מוכן לצאת?": everything to have before a search, in one list (UC-F03, UC-F06, decisions 73 and 85), each open item
 * with its own way to finish it. Joining and viewing the mission stay open meanwhile.
 */
export function ReadinessPermissions() {
  const { color } = useTheme().theme;
  const { permissions, grant } = usePermissions();
  const offline = useOfflinePackage();
  // Until the phone says what it allows and holds, an item is not "missing", just not read yet.
  const read = permissions && offline.status !== 'checking';
  const blocked =
    read &&
    !startSearchBlockers(offline.savedParts, {
      location: permissions.location === 'granted',
      backgroundLocation: permissions.backgroundLocation === 'granted',
      push: permissions.push === 'granted',
    }).ready;

  return (
    <View>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[typography.title, styles.title, { color: color.ink }]}>
          מוכן לצאת?
        </Text>
        {read ? (
          <Text style={[typography.meta, { color: color.inkMuted }]}>
            {`${ltr(countDone(offline.status === 'ready', permissions))} מתוך ${ltr(4)}`}
          </Text>
        ) : null}
      </View>
      {blocked ? (
        <Text accessibilityRole="alert" style={[typography.caption, styles.blocked, { color: color.ink }]}>
          {BLOCKED}
        </Text>
      ) : null}
      <View accessibilityRole="list">
        <PackageRow {...offline} />
        {permissions ? <PermissionRows permissions={permissions} grant={grant} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  title: { flex: 1 },
  blocked: { paddingBottom: spacing.space2 },
});
