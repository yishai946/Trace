import { SCAN_SPACING_MAX_METERS, SCAN_SPACING_MIN_METERS } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import styles from './ScanRoutesPanel.module.css';

interface SpacingFieldProps {
  /** The spacing of the proposal shown, meters. */
  spacingMeters: number;
  busy: boolean;
  onPropose: (spacingMeters: number) => void;
}

const parse = (text: string) => {
  const value = Number(text);
  return Number.isFinite(value) && value >= SCAN_SPACING_MIN_METERS && value <= SCAN_SPACING_MAX_METERS ? value : null;
};

/** The distance between two stripes of a route: asks for a new proposal at that spacing. */
export function SpacingField({ spacingMeters, busy, onPropose }: SpacingFieldProps) {
  const [text, setText] = useState(String(spacingMeters));
  const value = parse(text);
  return (
    <div className={styles.row}>
      <TextField
        label="מרווח בין פסים (מ׳)"
        inputMode="numeric"
        ltr
        value={text}
        onChange={setText}
        isInvalid={value === null}
        errorMessage={`בין ${SCAN_SPACING_MIN_METERS} ל־${SCAN_SPACING_MAX_METERS} מטר`}
      />
      <Button
        variant="secondary"
        isDisabled={busy || value === null}
        onPress={() => value !== null && onPropose(value)}
      >
        הצע מחדש
      </Button>
    </div>
  );
}
