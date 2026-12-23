import { Alert } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import RequestDetail from '@/app/request/[id]';
import * as donationService from '@/services/donationService';
import { geocodeHospital } from '@/services/geocodeService';
import { getProfile } from '@/services/profileService';
import { renderScreen } from './renderScreen';

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
jest.mock('@/services/authService', () => ({
  getSession: () => Promise.resolve({ user: { id: 'donor-1', email: 'donor@blooddono.demo' } }),
}));
jest.mock('@/services/donationService');
jest.mock('@/services/geocodeService');
jest.mock('@/services/profileService');
jest.mock('@/hooks/useLocation', () => ({ useLocation: () => ({ coords: null }) }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'req-1' }),
  useRouter: () => ({ push: mockPush }),
  Link: jest.requireActual('react-native').Text,
}));

const getDetails = donationService.getRequestDetails as jest.Mock;
const getMine = donationService.getMyRequests as jest.Mock;
const accept = donationService.acceptRequest as jest.Mock;

const request = {
  id: 'req-1',
  recipient_name: 'Rasha Kamal',
  recipient_governorate: 'Cairo',
  recipient_city: 'Nasr City',
  hospital_name: 'Dar El Shefa Hospital',
  full_address: 'Oncology unit',
  blood_group: 'O+',
  donation_date: '2099-05-29',
  donation_time: '18:00:00',
  request_message: 'Two units needed.',
  donation_status: 'pending',
};

const pressDonateAndConfirm = async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) => buttons?.[1]?.onPress?.());
  fireEvent.press(await screen.findByLabelText('I can donate'));
};

describe('Request screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getDetails.mockResolvedValue(request);
    getMine.mockResolvedValue([]);
    accept.mockResolvedValue(undefined);
    (getProfile as jest.Mock).mockResolvedValue({ display_name: 'Demo Donor', blood_group: 'O+' });
    (geocodeHospital as jest.Mock).mockResolvedValue({ latitude: 30, longitude: 31, exact: true });
  });

  test('accepting makes you the donor and says so', async () => {
    renderScreen(<RequestDetail />);
    await pressDonateAndConfirm();
    expect(await screen.findByText('You are the donor for this request. Thank you.')).toBeTruthy();
    expect(accept).toHaveBeenCalledWith('req-1');
  });

  test('does not accept a request somebody else took while the screen was open', async () => {
    renderScreen(<RequestDetail />);
    await screen.findByLabelText('I can donate');
    getDetails.mockResolvedValue({ ...request, donation_status: 'inprogress' });
    await pressDonateAndConfirm();
    expect(await screen.findByText('This request has a donor matched.')).toBeTruthy();
    expect(accept).not.toHaveBeenCalled();
  });

  test('explains why an incompatible donor cannot accept', async () => {
    (getProfile as jest.Mock).mockResolvedValue({ display_name: 'Demo Donor', blood_group: 'AB+' });
    renderScreen(<RequestDetail />);
    expect(await screen.findByText("AB+ blood can't be given to O+ patients.")).toBeTruthy();
    expect(screen.queryByLabelText('I can donate')).toBeNull();
  });

  test('does not offer your own request to you', async () => {
    getMine.mockResolvedValue([{ ...request, donor_name: null, donor_email: null }]);
    renderScreen(<RequestDetail />);
    expect(await screen.findByText(/This is your own request/)).toBeTruthy();
    expect(screen.queryByLabelText('I can donate')).toBeNull();
  });

  test('says when the pin is the city and sends directions to the typed address', async () => {
    (geocodeHospital as jest.Mock).mockResolvedValue({ latitude: 30, longitude: 31, exact: false });
    renderScreen(<RequestDetail />);
    expect(
      await screen.findByText("This hospital isn't on the map, so the pin shows Nasr City."),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Directions'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/map',
      params: {
        lat: 30,
        lng: 31,
        label: 'Nasr City',
        destination: 'Dar El Shefa Hospital, Oncology unit, Nasr City, Cairo',
      },
    });
  });

  test('offers another try when the request does not load', async () => {
    getDetails.mockRejectedValueOnce(new Error('Network request failed'));
    renderScreen(<RequestDetail />);
    fireEvent.press(await screen.findByText('Try again'));
    await waitFor(() => expect(screen.getByText('Rasha Kamal')).toBeTruthy());
  });
});
