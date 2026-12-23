import { Select, type SelectProps } from '@/components/form/Select';
import { BLOOD_GROUPS } from '@/utils/bloodCompat';

const OPTIONS = BLOOD_GROUPS.map((group) => ({ value: group, label: group }));

export function BloodGroupSelect(props: SelectProps) {
  return <Select {...props} options={OPTIONS} />;
}
