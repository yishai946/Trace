import { ComboField } from '../../../../components/SelectField/ComboField';
import { CATEGORY_OPTIONS } from '../../../../mission/categoryOptions';

/** The category by hand, for when the questionnaire cannot run. */
export function ManualCategory({ value, onChange }: { value: string; onChange: (category: string) => void }) {
  return (
    <ComboField
      label="קטגוריה (ידני)"
      value={value}
      onChange={onChange}
      options={CATEGORY_OPTIONS}
      noneLabel="לא ידוע"
    />
  );
}
