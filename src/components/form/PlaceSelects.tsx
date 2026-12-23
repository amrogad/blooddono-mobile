import { Select, type SelectProps } from '@/components/form/Select';
import governorates from '@/data/governorates.json';
import { citiesOf, localizeCity, localizeGov } from '@/utils/places';

export function GovernorateSelect(props: SelectProps) {
  const options = governorates.map(({ name }) => ({ value: name, label: localizeGov(name) }));
  return <Select {...props} options={options} />;
}

export function CitySelect({ governorate, ...props }: SelectProps & { governorate: string }) {
  const options = citiesOf(governorate).map(({ name }) => ({ value: name, label: localizeCity(name) }));
  return <Select {...props} options={options} enabled={options.length > 0} />;
}
