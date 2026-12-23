import { Alert, Linking } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import MyRequests from '@/app/my-requests';
import { getMyRequests, updateDonationRequest } from '@/services/donationService';
import { renderScreen } from './renderScreen';

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
jest.mock('@/services/authService', () => ({
  getSession: () => Promise.resolve({ user: { id: 'owner-1', email: 'owner@example.com' } }),
}));
jest.mock('@/services/donationService');
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const getMine = getMyRequests as jest.Mock;

const matched = {
  id: 'req-1',
  recipient_name: 'Mona Khaled',
  recipient_governorate: 'Cairo',
  recipient_city: 'Nasr City',
  blood_group: 'A+',
  donation_date: '2099-05-29',
  donation_time: '18:00:00',
  donation_status: 'inprogress',
  donor_name: 'Omar Hassan',
  donor_email: 'omar@example.com',
};

describe('My requests screen', () => {
  beforeEach(() => jest.clearAllMocks());

  test('shows who accepted and how to reach them', async () => {
    getMine.mockResolvedValue([matched]);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    renderScreen(<MyRequests />);

    expect(await screen.findByText('Omar Hassan accepted this request')).toBeTruthy();
    fireEvent.press(screen.getByText('omar@example.com'));
    expect(open).toHaveBeenCalledWith('mailto:omar@example.com');
  });

  test('asks before cancelling a request', async () => {
    getMine.mockResolvedValue([matched]);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderScreen(<MyRequests />);

    fireEvent.press(await screen.findByLabelText('Cancel request'));
    expect(updateDonationRequest).not.toHaveBeenCalled();

    alert.mock.calls[0][2]?.[1].onPress?.();
    await waitFor(() =>
      expect(updateDonationRequest).toHaveBeenCalledWith('req-1', { donation_status: 'canceled' }),
    );
  });

  test('offers another try when the list does not load', async () => {
    getMine.mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue([matched]);
    renderScreen(<MyRequests />);
    fireEvent.press(await screen.findByText('Try again'));
    expect(await screen.findByText('Mona Khaled')).toBeTruthy();
  });
});
