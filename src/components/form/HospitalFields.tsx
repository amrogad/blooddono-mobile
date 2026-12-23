import { useTranslation } from 'react-i18next';

import { Field, TextField } from '@/components/form/Field';
import { CitySelect, GovernorateSelect } from '@/components/form/PlaceSelects';
import type { RequestFields } from '@/services/donationService';

type Props = {
  form: RequestFields;
  onChange: (patch: Partial<RequestFields>) => void;
};

export function HospitalFields({ form, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Field label={t('create.governorate')}>
        <GovernorateSelect
          value={form.recipient_governorate}
          placeholder={t('create.selectGovernorate')}
          onChange={(recipient_governorate) => onChange({ recipient_governorate, recipient_city: '' })}
        />
      </Field>
      <Field label={t('create.city')}>
        <CitySelect
          governorate={form.recipient_governorate}
          value={form.recipient_city}
          placeholder={t('create.selectCity')}
          onChange={(recipient_city) => onChange({ recipient_city })}
        />
      </Field>
      <TextField
        label={t('create.hospital')}
        placeholder={t('create.hospitalPlaceholder')}
        value={form.hospital_name}
        onChangeText={(hospital_name) => onChange({ hospital_name })}
      />
      <TextField
        label={t('create.fullAddress')}
        placeholder={t('create.addressPlaceholder')}
        value={form.full_address}
        onChangeText={(full_address) => onChange({ full_address })}
      />
    </>
  );
}
