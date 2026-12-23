import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Picker } from '@react-native-picker/picker';

import FindDonors from '@/app/(tabs)/donors';
import { getProfile, searchDonors } from '@/services/profileService';
import { renderScreen } from './renderScreen';

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
jest.mock('@/services/authService', () => ({
  getSession: () => Promise.resolve({ user: { id: 'donor-1' } }),
}));
jest.mock('@/services/profileService');

const search = searchDonors as jest.Mock;

const pick = (index: number, value: string) =>
  fireEvent(screen.UNSAFE_getAllByType(Picker)[index], 'valueChange', value);

describe('Find donors screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getProfile as jest.Mock).mockResolvedValue({ governorate: 'Cairo', city: 'Nasr City' });
    search.mockResolvedValue([
      { id: 'd1', display_name: 'Ramy Shawky', photo_url: null, blood_group: 'O-', governorate: 'Cairo', city: 'Nasr City' },
    ]);
  });

  test("searches the user's own city first", async () => {
    renderScreen(<FindDonors />);
    await waitFor(() =>
      expect(screen.UNSAFE_getAllByType(Picker)[1].props.selectedValue).toBe('Nasr City'),
    );
    fireEvent.press(screen.getByText('A+'));

    expect(await screen.findByText('Ramy Shawky')).toBeTruthy();
    expect(search).toHaveBeenCalledWith('A+', 'Cairo', 'Nasr City');
  });

  test('waits for a city after the governorate changes', async () => {
    renderScreen(<FindDonors />);
    await waitFor(() =>
      expect(screen.UNSAFE_getAllByType(Picker)[1].props.selectedValue).toBe('Nasr City'),
    );
    pick(0, 'Giza');
    fireEvent.press(screen.getByText('A+'));
    expect(search).not.toHaveBeenCalled();

    pick(1, 'Imbaba');
    await waitFor(() => expect(search).toHaveBeenCalledWith('A+', 'Giza', 'Imbaba'));
  });
});
