// No imports: index.ts runs on Deno and the tests run on Jest.

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Patient's group to the donor groups that are safe for them. The same table as
// compatible_donor_types in the database. It goes into the prompt, because the
// model left out groups when it answered from memory.
export const CAN_RECEIVE_FROM: Record<string, string[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function stripDashes(text: string, locale = 'en'): string {
  const comma = locale === 'ar' ? '، ' : ', ';
  return text
    // A dash between two numbers is a range, like "4-6 weeks".
    .replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2')
    .replace(/\s*[—–]\s*/g, comma);
}

// Only a filler word followed by punctuation goes, so "Of course you can donate"
// keeps its meaning.
const OPENER = /^\s*(?:sure(?: thing)?|certainly|of course|absolutely|بالتأكيد|بالطبع)\s*[!.,،:]+\s*/i;

export function stripOpener(text: string): string {
  const rest = text.replace(OPENER, '');
  if (!rest) return text;
  return rest === text ? text : rest.charAt(0).toUpperCase() + rest.slice(1);
}

// Both apps show a permanent "not medical advice" line under the chat, so a reply
// that repeats it loses that sentence. Advice to see a doctor stays.
const DISCLAIMER = [
  String.raw`\b(?:not|isn['’]t|doesn['’]t)\s+(?:(?:constitute|intended|meant|as|to|be|provide|replace|personal|personalized|professional|a|an|any)\s+)*medical advice\b`,
  String.raw`\bsubstitute for (?:\w+\s+)*medical advice\b`,
  String.raw`\binformational (?:purposes )?only\b`,
  String.raw`(?:ليست?|لا\s+(?:تعد|يعد|تُعد|يُعد|تعتبر|يعتبر))\s+(?:بديل\S*\s+عن\s+)?(?:ال)?نصيحة (?:ال)?طبية`,
  'للعلم فقط',
].join('|');

const DISCLAIMER_SENTENCE = new RegExp(
  String.raw`\s*[^.!?؟]*(?:${DISCLAIMER})[^.!?؟]*[.!?؟]*\s*$`,
  'i',
);

// The same thing said first: "I'm not a doctor, but...".
const DISCLAIMER_OPENER =
  /^\s*(?:(?:I['’]m|I am) not a (?:doctor|medical professional|medical expert|healthcare professional)|(?:أنا\s+)?لست\s+طبيب\S*)\s*[,،.!]?\s*(?:(?:but|however|ولكن|لكن)\s*[,،]?\s*)?/i;

export function stripDisclaimer(text: string): string {
  let stripped = text.replace(DISCLAIMER_SENTENCE, '').trim();
  const rest = stripped.replace(DISCLAIMER_OPENER, '');
  if (rest !== stripped) stripped = rest.charAt(0).toUpperCase() + rest.slice(1);
  // Nothing else to show if that was the whole reply.
  return stripped || text;
}

const withArticle = (group: string) => `${group.startsWith('B') ? 'a' : 'an'} ${group}`;

export function compatibilityReference(): string {
  return Object.entries(CAN_RECEIVE_FROM)
    .map(([recipient, donors]) => `${withArticle(recipient)} patient can receive from ${donors.join(', ')}`)
    .join('; ');
}

export type Profile = {
  blood_group: string | null;
  governorate: string | null;
  city: string | null;
};

export type DonorRow = { blood_group: string };

// The model sends null for a detail it has not been told, and Groq rejects the
// request unless the schema allows it.
const OPTIONAL_TEXT = ['string', 'null'];

export const DRAFT_REQUEST_TOOL = {
  type: 'function',
  function: {
    name: 'draft_donation_request',
    description:
      'Prepares a draft blood donation request and shows it to the user as a card they must ' +
      'confirm before anything is saved. Calling this does not post the request and does not ' +
      'notify anyone. Call it once you have gathered the patient details from the user. Any ' +
      'detail you leave out comes back as a list of what is still missing, so call it as soon ' +
      'as you have most of the answers rather than interrogating the user first. Never guess a ' +
      'blood group, hospital, address, date or time: ask for them.',
    parameters: {
      type: 'object',
      properties: {
        recipientName: {
          type: OPTIONAL_TEXT,
          description: 'Name of the patient who needs the blood.',
        },
        // Not an enum: the model sends "" when it has not been told the group, and Groq
        // would reject that. resolveDraftArgs checks the value.
        bloodGroup: {
          type: OPTIONAL_TEXT,
          description:
            "The patient's blood group, one of " +
            BLOOD_GROUPS.join(', ') +
            ". Never assume the user's own group. Leave it out if you have not been told it.",
        },
        hospitalName: {
          type: OPTIONAL_TEXT,
          description: 'Hospital where the donation happens.',
        },
        governorate: {
          type: OPTIONAL_TEXT,
          description: 'Governorate. Omit to derive it from the city.',
        },
        city: {
          type: OPTIONAL_TEXT,
          description: "City of the hospital. Defaults to the user's city.",
        },
        address: { type: OPTIONAL_TEXT, description: 'Street address of the hospital.' },
        date: {
          type: OPTIONAL_TEXT,
          description:
            'Date needed as YYYY-MM-DD, today or later. Resolve wording like "tomorrow" ' +
            "against today's date given in your instructions.",
        },
        time: { type: OPTIONAL_TEXT, description: 'Time needed as HH:MM on a 24-hour clock.' },
        message: {
          type: OPTIONAL_TEXT,
          description:
            'Short note for donors saying why the blood is needed. Write it yourself from ' +
            'what the user already told you, in their words. Only ask for one if they gave ' +
            'no reason at all.',
        },
      },
      required: [],
    },
  },
};

export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'find_compatible_donors',
      description:
        'Counts registered donors who can safely donate to a patient of a given blood group ' +
        'in a given Egyptian city. Call this whenever the user asks who can donate to them, ' +
        'how many donors are near them, or whether anyone is available to help. ' +
        'Returns counts grouped by donor blood group. It never returns names or contact details, ' +
        'so do not promise the user any specific person.',
      parameters: {
        type: 'object',
        properties: {
          bloodGroup: {
            type: OPTIONAL_TEXT,
            enum: [...BLOOD_GROUPS, null],
            description: "The patient's blood group. Omit to use the signed-in user's own group.",
          },
          governorate: {
            type: OPTIONAL_TEXT,
            description: "Governorate to search. Omit to use the signed-in user's governorate.",
          },
          city: {
            type: OPTIONAL_TEXT,
            description: "City to search. Omit to use the signed-in user's city.",
          },
        },
        required: [],
      },
    },
  },
];

// Signed-out visitors cannot post, so the model never sees the drafting tool.
export function toolsFor(canCreateRequests: boolean) {
  return canCreateRequests ? [...TOOLS, DRAFT_REQUEST_TOOL] : TOOLS;
}

// People say "Nasr City", not "Nasr City, Cairo". City names are unique across the
// 27 governorates, so the city is enough.
export const CITY_TO_GOVERNORATE: Record<string, string> = {
  '10th of Ramadan': 'Sharqia',
  '6th of October': 'Giza',
  'Abnub': 'Asyut',
  'Abu Hammad': 'Sharqia',
  'Abu Hummus': 'Beheira',
  'Abu Simbel': 'Aswan',
  'Abu Sultan': 'Ismailia',
  'Abu Tig': 'Asyut',
  'Aga': 'Dakahlia',
  'Agami': 'Alexandria',
  'Akhmim': 'Sohag',
  'Arbaeen': 'Suez',
  'Arish': 'North Sinai',
  'Ashmoun': 'Monufia',
  'Aswan City': 'Aswan',
  'Asyut City': 'Asyut',
  'Ataqa': 'Suez',
  'Bahariya': 'New Valley',
  'Balat': 'New Valley',
  'Baltim': 'Kafr El Sheikh',
  'Banha': 'Qalyubia',
  'Belbeis': 'Sharqia',
  'Beni Hassan': 'Minya',
  'Beni Suef City': 'Beni Suef',
  'Biba': 'Beni Suef',
  'Bir al-Abd': 'North Sinai',
  'Borg El Arab': 'Alexandria',
  'Dabaa': 'Matrouh',
  'Dahab': 'South Sinai',
  'Dakhla': 'New Valley',
  'Damanhour': 'Beheira',
  'Damietta City': 'Damietta',
  'Dendera': 'Qena',
  'Desouk': 'Kafr El Sheikh',
  'Edfu': 'Aswan',
  'Edku': 'Beheira',
  'El Alamein': 'Matrouh',
  'El Dawahy': 'Port Said',
  'El Mahalla El Kubra': 'Gharbia',
  'El Manakh': 'Port Said',
  'El Qurna': 'Luxor',
  'El Quseir': 'Red Sea',
  'El Zohour': 'Port Said',
  'Esna': 'Luxor',
  'Faisal': 'Suez',
  'Faiyum City': 'Faiyum',
  'Farafra': 'New Valley',
  'Faraskour': 'Damietta',
  'Fashn': 'Beni Suef',
  'Fayed': 'Ismailia',
  'Fuwwah': 'Kafr El Sheikh',
  'Ganayen': 'Suez',
  'Girga': 'Sohag',
  'Giza City': 'Giza',
  'Haram': 'Giza',
  'Heliopolis': 'Cairo',
  'Hurghada': 'Red Sea',
  'Ibsheway': 'Faiyum',
  'Imbaba': 'Giza',
  'Ismailia City': 'Ismailia',
  'Kafr El Dawwar': 'Beheira',
  'Kafr El Sheikh City': 'Kafr El Sheikh',
  'Kafr El Zayat': 'Gharbia',
  'Kafr Saad': 'Damietta',
  'Karnak': 'Luxor',
  'Khanka': 'Qalyubia',
  'Kharga': 'New Valley',
  'Kom Ombo': 'Aswan',
  'Luxor City': 'Luxor',
  'Maadi': 'Cairo',
  'Maidum': 'Beni Suef',
  'Mallawi': 'Minya',
  'Manfalut': 'Asyut',
  'Mansoura': 'Dakahlia',
  'Marsa Alam': 'Red Sea',
  'Marsa Matrouh': 'Matrouh',
  'Menouf': 'Monufia',
  'Miami': 'Alexandria',
  'Minya City': 'Minya',
  'Minya El Qamh': 'Sharqia',
  'Mit Ghamr': 'Dakahlia',
  'Montaza': 'Alexandria',
  'Nag Hammadi': 'Qena',
  'Nakhl': 'North Sinai',
  'Naqada': 'Qena',
  'Nasr City': 'Cairo',
  'Nasr El Nuba': 'Aswan',
  'New Cairo': 'Cairo',
  'New Damietta': 'Damietta',
  'Nuweiba': 'South Sinai',
  'Obour': 'Qalyubia',
  'Port Fouad': 'Port Said',
  'Port Said City': 'Port Said',
  'Qalyub': 'Qalyubia',
  'Qantara': 'Ismailia',
  'Qena City': 'Qena',
  'Quesna': 'Monufia',
  'Qus': 'Qena',
  'Rafah': 'North Sinai',
  'Ras El Bar': 'Damietta',
  'Ras Gharib': 'Red Sea',
  'Rashid': 'Beheira',
  'Sadat City': 'Monufia',
  'Safaga': 'Red Sea',
  'Saint Catherine': 'South Sinai',
  'Sallum': 'Matrouh',
  'Samalut': 'Minya',
  'Samannoud': 'Gharbia',
  'Sharm El Sheikh': 'South Sinai',
  'Sheikh Zayed': 'Giza',
  'Sheikh Zuweid': 'North Sinai',
  'Sherbin': 'Dakahlia',
  'Shibin El Kom': 'Monufia',
  'Shubra': 'Cairo',
  'Shubra El Kheima': 'Qalyubia',
  'Sidfa': 'Asyut',
  'Sidi Gaber': 'Alexandria',
  'Sidi Salem': 'Kafr El Sheikh',
  'Sinnuris': 'Faiyum',
  'Siwa': 'Matrouh',
  'Sohag City': 'Sohag',
  'Suez City': 'Suez',
  'Taba': 'South Sinai',
  'Tahta': 'Sohag',
  'Talkha': 'Dakahlia',
  'Tamiya': 'Faiyum',
  'Tanta': 'Gharbia',
  'Tell El Kebir': 'Ismailia',
  'Tima': 'Sohag',
  'Tod': 'Luxor',
  'Tuna El Gebel': 'Minya',
  'Tunis Village': 'Faiyum',
  'Wasta': 'Beni Suef',
  'Zagazig': 'Sharqia',
  'Zefta': 'Gharbia',
};

export function governorateForCity(city: string): string {
  const needle = city.trim().toLowerCase();
  for (const [name, governorate] of Object.entries(CITY_TO_GOVERNORATE)) {
    if (name.toLowerCase() === needle) return governorate;
  }
  return '';
}

export type ResolvedArgs =
  | { ok: true; bloodGroup: string; governorate: string; city: string }
  | { ok: false; missing: string[] };

// Anything the model leaves out comes from the caller's own profile.
export function resolveDonorArgs(
  args: Partial<Record<'bloodGroup' | 'governorate' | 'city', unknown>>,
  profile: Profile | null,
): ResolvedArgs {
  const pick = (fromModel: unknown, fromProfile: string | null | undefined) => {
    const v = typeof fromModel === 'string' && fromModel.trim() ? fromModel.trim() : fromProfile;
    return typeof v === 'string' && v.trim() ? v.trim() : '';
  };

  const bloodGroup = pick(args.bloodGroup, profile?.blood_group);
  const namedCity = pick(args.city, null);
  const city = namedCity || pick(null, profile?.city);
  // A city the user named decides the governorate, ahead of the profile.
  const governorate =
    pick(args.governorate, null) ||
    (namedCity ? governorateForCity(namedCity) : '') ||
    pick(null, profile?.governorate) ||
    (city ? governorateForCity(city) : '');

  const missing: string[] = [];
  if (!bloodGroup) missing.push('bloodGroup');
  if (!governorate) missing.push('governorate');
  if (!city) missing.push('city');
  if (missing.length) return { ok: false, missing };

  return { ok: true, bloodGroup, governorate, city };
}

// Same names as the request columns. No requester_id: the database sets it.
export type RequestDraft = {
  recipient_name: string;
  blood_group: string;
  hospital_name: string;
  recipient_governorate: string;
  recipient_city: string;
  full_address: string;
  donation_date: string;
  donation_time: string;
  request_message: string;
};

export type ResolvedDraft =
  | { ok: true; draft: RequestDraft; summary: string }
  | { ok: false; missing: string[] };

const CAPS = {
  recipientName: 120,
  hospitalName: 160,
  address: 240,
  message: 600,
};

const text = (value: unknown, cap: number) =>
  typeof value === 'string' ? value.trim().slice(0, cap) : '';

// The round trip through Date rejects days like 2026-02-31.
function isoDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return '';
  const day = value.trim();
  const parsed = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day ? '' : day;
}

// "2:30 PM" is refused, because guessing wrong would move a hospital appointment.
function clockTime(value: unknown): string {
  if (typeof value !== 'string') return '';
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value.trim())
    ? value.trim().slice(0, 5)
    : '';
}

type DraftArgKey =
  | 'recipientName'
  | 'bloodGroup'
  | 'hospitalName'
  | 'governorate'
  | 'city'
  | 'address'
  | 'date'
  | 'time'
  | 'message';

// today is passed in so the caller decides the timezone.
export function resolveDraftArgs(
  args: Partial<Record<DraftArgKey, unknown>>,
  profile: Profile | null,
  today: string,
): ResolvedDraft {
  const recipientName = text(args.recipientName, CAPS.recipientName);
  const hospitalName = text(args.hospitalName, CAPS.hospitalName);
  const address = text(args.address, CAPS.address);
  const message = text(args.message, CAPS.message);

  // Never the profile's group: the requester is not the patient.
  const claimedGroup = text(args.bloodGroup, 8).toUpperCase();
  const bloodGroup = BLOOD_GROUPS.includes(claimedGroup) ? claimedGroup : '';

  const namedCity = text(args.city, 80);
  const city = namedCity || text(profile?.city, 80);
  const governorate =
    text(args.governorate, 80) ||
    (namedCity ? governorateForCity(namedCity) : '') ||
    text(profile?.governorate, 80) ||
    (city ? governorateForCity(city) : '');

  const date = isoDate(args.date);
  const time = clockTime(args.time);

  const missing: string[] = [];
  if (!recipientName) missing.push('recipientName');
  if (!bloodGroup) missing.push('bloodGroup');
  if (!hospitalName) missing.push('hospitalName');
  if (!governorate) missing.push('governorate');
  if (!city) missing.push('city');
  if (!address) missing.push('address');
  if (!date || date < today) missing.push('date');
  if (!time) missing.push('time');
  if (!message) missing.push('message');
  if (missing.length) return { ok: false, missing };

  const draft: RequestDraft = {
    recipient_name: recipientName,
    blood_group: bloodGroup,
    hospital_name: hospitalName,
    recipient_governorate: governorate,
    recipient_city: city,
    full_address: address,
    donation_date: date,
    donation_time: time,
    request_message: message,
  };

  return {
    ok: true,
    draft,
    // Facts only. The model repeats anything here that reads like an instruction.
    summary:
      `A draft card for ${recipientName} (${bloodGroup}, ${hospitalName}, ${city}, ` +
      `${date} at ${time}) is now on the user's screen. Nothing has been saved.`,
  };
}

// Only counts reach Groq, never donor names or photos.
export function summarizeDonors(rows: DonorRow[], where: { bloodGroup: string; governorate: string; city: string }) {
  const byBloodGroup: Record<string, number> = {};
  for (const row of rows) {
    if (!row?.blood_group) continue;
    byBloodGroup[row.blood_group] = (byBloodGroup[row.blood_group] ?? 0) + 1;
  }

  // A finished sentence, because the model miscounts when it reads the object.
  const breakdown = Object.entries(byBloodGroup)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([group, count]) => `${count} ${group}`)
    .join(', ');

  return {
    patientBloodGroup: where.bloodGroup,
    governorate: where.governorate,
    city: where.city,
    totalDonors: rows.length,
    byBloodGroup,
    summary: rows.length
      ? `${rows.length} ${rows.length === 1 ? 'donor' : 'donors'} in ${where.city}, ${where.governorate} can donate to ${withArticle(where.bloodGroup)} patient: ${breakdown}.`
      : `No registered donors in ${where.city}, ${where.governorate} can donate to ${withArticle(where.bloodGroup)} patient.`,
  };
}

export function isValidBloodGroup(value: string): boolean {
  return BLOOD_GROUPS.includes(value);
}
