import i18n from '@/i18n';
import type { RequestFields } from '@/services/donationService';
import { requestDateTime } from '@/utils/urgency';

const REQUIRED: [keyof RequestFields, string][] = [
  ['recipient_name', 'validation.recipientName'],
  ['recipient_governorate', 'validation.governorate'],
  ['recipient_city', 'validation.city'],
  ['hospital_name', 'validation.hospitalName'],
  ['full_address', 'validation.fullAddress'],
  ['blood_group', 'validation.bloodGroup'],
  ['request_message', 'validation.message'],
];

export function requestError(form: RequestFields, now = new Date()): string | null {
  const missing = REQUIRED.find(([field]) => !form[field].trim());
  if (missing) return i18n.t(missing[1]);
  if (requestDateTime(form.donation_date, form.donation_time) <= now) return i18n.t('validation.past');
  return null;
}
