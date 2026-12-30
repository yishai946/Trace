import { AlertBanners } from '../components/AlertBanners';
import { SosScreen } from '../components/SosScreen';

/** Fm12 over a report form (UC-F13): "back" returns to the form with what was typed in it (#1239). */
export default function SosOverFormScreen() {
  return (
    <>
      <SosScreen overForm />
      {/* This screen covers the mission screens and their alerts, so another searcher's SOS is said here too (UC-C14). */}
      <AlertBanners />
    </>
  );
}
