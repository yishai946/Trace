import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QrScanner } from '.';
import { ThemeProvider } from '../../theme';

const camera = vi.hoisted(() => ({
  permission: { granted: false, canAskAgain: true, status: 'undetermined' },
  request: vi.fn(),
}));
vi.mock('expo-camera', () => ({
  useCameraPermissions: () => [camera.permission, camera.request],
  CameraView: () => <div data-testid="camera" />,
}));

const show = (autoAsk = true) => render(<QrScanner onScan={() => {}} autoAsk={autoAsk} />, { wrapper: ThemeProvider });

beforeEach(() => {
  camera.permission = { granted: false, canAskAgain: true, status: 'undetermined' };
  camera.request.mockReset();
});

describe('QrScanner', () => {
  it('opens the camera without a press when it is already allowed', () => {
    camera.permission = { granted: true, canAskAgain: true, status: 'granted' };
    show();
    expect(screen.getByTestId('camera')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(camera.request).not.toHaveBeenCalled();
  });

  it('asks for the camera once, by itself, when it was never asked', () => {
    const { rerender } = show();
    rerender(<QrScanner onScan={() => {}} autoAsk />);
    expect(camera.request).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'הפעל מצלמה' })).toBeInTheDocument();
  });

  it('does not ask by itself when the screen already has a code', () => {
    show(false);
    expect(camera.request).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'הפעל מצלמה' })).toBeInTheDocument();
  });

  it('does not ask again by itself after a refusal', () => {
    camera.permission = { granted: false, canAskAgain: true, status: 'denied' };
    show();
    expect(camera.request).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'הפעל מצלמה' })).toBeInTheDocument();
  });

  it('points to the typed code when the camera cannot be asked for', () => {
    camera.permission = { granted: false, canAskAgain: false, status: 'denied' };
    show();
    expect(screen.getByText('אין הרשאה למצלמה. אפשר להזין את הקוד למטה.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
