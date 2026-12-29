import { InfoHint } from '../../components/InfoHint';

/** What the probability column means, in place of a note over the whole page (decision 38: areas may overlap). */
export function PoaHint() {
  return (
    <InfoHint label="מה זו הסתברות (POA)?">
      הסיכוי שהנעדר נמצא באזור, לפי מה שידוע עד עכשיו. אזורים שחופפים נספרים פעמיים, ולכן הסכום יכול לעבור 100%.
    </InfoHint>
  );
}
