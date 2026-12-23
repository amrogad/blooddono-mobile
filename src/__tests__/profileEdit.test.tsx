import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Picker } from '@react-native-picker/picker';

import ProfileEdit from '@/app/profile-edit';
import { getProfile, updateProfile } from '@/services/profileService';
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
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));

const profile = {
  display_name: 'Mona Khaled',
  photo_url: null,
  role: 'user',
  status: 'active',
  blood_group: 'A+',
  governorate: 'Cairo',
  city: 'Nasr City',
  is_searchable: true,
};

describe('Edit profile screen', () => {
  beforeEach(() => jest.clearAllMocks());

  test('waits for the profile, so saving cannot blank it', async () => {
    let load: (value: typeof profile) => void = () => {};
    (getProfile as jest.Mock).mockReturnValue(new Promise((resolve) => (load = resolve)));
    renderScreen(<ProfileEdit />);
    await waitFor(() => expect(getProfile).toHaveBeenCalled());
    expect(screen.queryByLabelText('Save profile')).toBeNull();

    await act(async () => load(profile));
    expect((await screen.findByLabelText('Display name')).props.value).toBe('Mona Khaled');
  });

  test('does not keep the old city after the governorate changes', async () => {
    (getProfile as jest.Mock).mockResolvedValue(profile);
    renderScreen(<ProfileEdit />);
    await screen.findByLabelText('Display name');

    const governorate = screen.UNSAFE_getAllByType(Picker)[1];
    fireEvent(governorate, 'valueChange', 'Giza');
    fireEvent.press(screen.getByLabelText('Save profile'));

    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        'donor-1',
        expect.objectContaining({ governorate: 'Giza', city: null }),
      ),
    );
  });
});
