import { Modal, StatusBar, type ModalProps } from 'react-native';
import { statusBarStyle, useTheme } from '../../theme';

/**
 * A dialog over the whole app. On Android it is a window of its own, which opens with white status bar icons whatever
 * the theme: unreadable on the day theme's light surfaces, so they are set once it is shown (#1210).
 */
export function FullScreenDialog(props: Omit<ModalProps, 'visible' | 'animationType' | 'onShow'>) {
  const { themeId } = useTheme();
  return (
    <Modal
      visible
      animationType="fade"
      {...props}
      onShow={() => StatusBar.setBarStyle(`${statusBarStyle(themeId)}-content`)}
    />
  );
}
