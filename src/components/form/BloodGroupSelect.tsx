import { Select, type SelectProps } from '@/components/form/Select';
import { BLOOD_GROUPS } from '@/utils/bloodCompat';

// The isolate characters keep "O+" from turning into "+O" in an Arabic list.
const OPTIONS = BLOOD_GROUPS.map((group) => ({ value: group, label: `\u2068${group}\u2069` }));

export function BloodGroupSelect(props: SelectProps) {
  return <Select {...props} options={OPTIONS} />;
}
