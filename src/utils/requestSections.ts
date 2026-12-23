import type { PendingRequest } from '@/services/donationService';
import { getUrgency, requestDateTime, type SectionKey } from '@/utils/urgency';

type Home = { governorate?: string | null; city?: string | null };

const SECTIONS: SectionKey[] = ['today', 'week', 'later', 'past'];

const distanceRank = (request: PendingRequest, home?: Home) => {
  if (!home?.governorate || request.recipient_governorate !== home.governorate) return 2;
  return request.recipient_city === home.city ? 0 : 1;
};

const neededAt = (request: PendingRequest) =>
  requestDateTime(request.donation_date, request.donation_time).getTime();

export function requestSections(requests: PendingRequest[], home?: Home, now = new Date()) {
  const sorted = [...requests].sort(
    (a, b) => distanceRank(a, home) - distanceRank(b, home) || neededAt(a) - neededAt(b),
  );
  return SECTIONS.map((key) => ({
    key,
    data: sorted.filter((r) => getUrgency(r.donation_date, r.donation_time, now).sectionKey === key),
  })).filter((section) => section.data.length > 0);
}
