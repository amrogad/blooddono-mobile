export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

// Patient's group to the donor groups that are safe for them. The same table as
// compatible_donor_types in the database.
const CAN_RECEIVE_FROM: Record<string, string[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function compatibleDonorsFor(recipient: string): string[] {
  return CAN_RECEIVE_FROM[recipient] ?? [];
}

export function canDonate(donorGroup: string | undefined | null, recipientGroup: string): boolean {
  if (!donorGroup) return false;
  return compatibleDonorsFor(recipientGroup).includes(donorGroup);
}
