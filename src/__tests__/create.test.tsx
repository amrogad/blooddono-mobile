import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import Create from '@/app/(tabs)/create';
import { createDonationRequest } from '@/services/donationService';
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
jest.mock('@/services/profileService');

let mockParams: { draft?: string } = {};
const mockRouter = { setParams: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
}));

const create = createDonationRequest as jest.Mock;

const draft = {
  recipient_name: 'Mona Fahmy',
  recipient_governorate: 'Cairo',
  recipient_city: 'Nasr City',
  hospital_name: 'Wadi El Nil Hospital',
  full_address: '12 Abbas El Akkad St',
  blood_group: 'O-',
  donation_date: '2099-08-24',
  donation_time: '14:30',
  request_message: 'Two units needed before surgery.',
};

describe('New request screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    create.mockResolvedValue({ id: 'req-1' });
    (getProfile as jest.Mock).mockResolvedValue({ display_name: 'Demo Donor' });
  });

  test('posts the draft the assistant handed over, then clears the form', async () => {
    mockParams = { draft: JSON.stringify(draft) };
    mockRouter.setParams.mockImplementation(() => {
      mockParams = {};
    });
    renderScreen(<Create />);
    await waitFor(() => expect(getProfile).toHaveBeenCalled());

    fireEvent.press(await screen.findByLabelText('Continue'));
    fireEvent.press(screen.getByLabelText('Post request'));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        ...draft,
        requester_id: 'donor-1',
        requester_name: 'Demo Donor',
        requester_email: 'donor@blooddono.demo',
      }),
    );
    expect(await screen.findByText('Who needs blood?')).toBeTruthy();
    expect(screen.getByLabelText("Patient's name").props.value).toBe('');
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  test('loads a new draft while the tab is already open', async () => {
    const view = renderScreen(<Create />);
    fireEvent.changeText(await screen.findByLabelText("Patient's name"), 'Someone else');

    mockParams = { draft: JSON.stringify(draft) };
    view.rerender(<Create />);

    expect((await screen.findByLabelText('Hospital')).props.value).toBe('Wadi El Nil Hospital');
  });

  test('refuses a time that has passed', async () => {
    mockParams = { draft: JSON.stringify({ ...draft, donation_date: '2020-01-01' }) };
    renderScreen(<Create />);

    fireEvent.press(await screen.findByLabelText('Continue'));
    fireEvent.press(screen.getByLabelText('Post request'));

    expect(await screen.findByText('This time has already passed.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  test('opens an empty form when the link carries an unreadable draft', async () => {
    mockParams = { draft: 'not json' };
    renderScreen(<Create />);
    expect(await screen.findByText('Who needs blood?')).toBeTruthy();
  });
});
