import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { RequestDraftCard } from '@/components/RequestDraftCard';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { AuthProvider } from '@/providers/AuthProvider';
import * as donationService from '@/services/donationService';
import type { RequestFields } from '@/services/donationService';

const session = {
  user: { id: 'donor-1', email: 'donor@blooddono.demo' },
};

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  },
}));

jest.mock('@/services/authService', () => ({
  getSession: jest.fn().mockResolvedValue({ user: { id: 'donor-1', email: 'donor@blooddono.demo' } }),
  signIn: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('@/services/donationService', () => ({
  createDonationRequest: jest.fn(),
}));

const mockUseProfile = jest.fn(() => ({ data: { display_name: 'Demo Donor' } }));
jest.mock('@/hooks/useProfile', () => ({
  useProfile: (...args: unknown[]) => mockUseProfile(...(args as [])),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const createRequest = donationService.createDonationRequest as jest.Mock;

const draft: RequestFields = {
  recipient_name: 'Mona Fahmy',
  blood_group: 'O-',
  hospital_name: 'Wadi El Nil Hospital',
  recipient_governorate: 'Cairo',
  recipient_city: 'Nasr City',
  full_address: '12 Abbas El Akkad St',
  donation_date: '2027-08-24',
  donation_time: '14:30',
  request_message: 'Two units needed before surgery.',
};

const onPosted = jest.fn();
const onClose = jest.fn();

const queryClient = new QueryClient();
const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

const renderCard = (postedId?: string) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <RequestDraftCard
            draft={draft}
            postedId={postedId}
            onPosted={onPosted}
            onClose={onClose}
          />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );

const PROFILE = { data: { display_name: 'Demo Donor' } };

describe('RequestDraftCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseProfile.mockReturnValue(PROFILE);
  });

  test('shows the drafted request so it can be checked before posting', async () => {
    renderCard();

    expect(await screen.findByText('Mona Fahmy')).toBeTruthy();
    expect(screen.getByText('O-')).toBeTruthy();
    expect(screen.getByText(/Wadi El Nil Hospital/)).toBeTruthy();
    expect(screen.getByText('Two units needed before surgery.')).toBeTruthy();
    expect(createRequest).not.toHaveBeenCalled();
  });

  test('stamps the signed-in user onto the row rather than trusting the draft', async () => {
    createRequest.mockResolvedValue({ id: 'req-1' });
    renderCard();

    fireEvent.press(await screen.findByLabelText('Confirm and post'));

    await waitFor(() => expect(createRequest).toHaveBeenCalled());
    expect(createRequest).toHaveBeenCalledWith({
      ...draft,
      requester_id: session.user.id,
      requester_name: 'Demo Donor',
      requester_email: session.user.email,
    });
    expect(onPosted).toHaveBeenCalledWith('req-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['requests'] });
  });

  test('confirms once even when the button is pressed twice', async () => {
    let resolvePost: (row: { id: string }) => void = () => {};
    createRequest.mockReturnValue(new Promise((r) => { resolvePost = r; }));
    renderCard();

    const confirm = await screen.findByLabelText('Confirm and post');
    fireEvent.press(confirm);
    fireEvent.press(confirm);
    resolvePost({ id: 'req-1' });

    await waitFor(() => expect(onPosted).toHaveBeenCalledTimes(1));
    expect(createRequest).toHaveBeenCalledTimes(1);
  });

  test('offers a link instead of a confirm button once it has been posted', async () => {
    renderCard('req-1');

    expect(await screen.findByText('Your request is live.')).toBeTruthy();
    expect(screen.queryByLabelText('Confirm and post')).toBeNull();

    fireEvent.press(screen.getByLabelText('View'));
    expect(mockPush).toHaveBeenCalledWith('/request/req-1');
  });

  test('keeps the draft on screen to retry when the insert fails', async () => {
    createRequest.mockRejectedValue(new Error('RLS'));
    renderCard();

    fireEvent.press(await screen.findByLabelText('Confirm and post'));

    await waitFor(() =>
      expect(
        screen.getByText('Could not post that. Try again, or open it in the full form.'),
      ).toBeTruthy(),
    );
    expect(onPosted).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Confirm and post')).toBeTruthy();
  });

  test('waits for the profile rather than posting a blank requester name', async () => {
    mockUseProfile.mockReturnValue({ data: undefined } as never);
    renderCard();

    fireEvent.press(await screen.findByLabelText('Confirm and post'));

    expect(createRequest).not.toHaveBeenCalled();
    expect(onPosted).not.toHaveBeenCalled();
  });

  test('discards the draft without posting it', async () => {
    renderCard();

    fireEvent.press(await screen.findByLabelText('Discard this draft'));

    expect(onClose).toHaveBeenCalledWith('dismissed');
    expect(createRequest).not.toHaveBeenCalled();
  });

  test('hands the draft to the full form when a field needs editing', async () => {
    renderCard();

    fireEvent.press(await screen.findByLabelText('Open in the full form'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/create',
      params: { draft: JSON.stringify(draft) },
    });
    // Otherwise the card could still post what the form is about to post.
    expect(onClose).toHaveBeenCalledWith('moved');
    expect(createRequest).not.toHaveBeenCalled();
  });
});
