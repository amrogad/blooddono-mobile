import { Linking } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import Login from '@/app/(auth)/login';
import * as authService from '@/services/authService';
import { renderScreen } from './renderScreen';

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

jest.mock('@/services/authService', () => ({
  getSession: jest.fn().mockResolvedValue(null),
  signIn: jest.fn(),
  signOut: jest.fn(),
}));

const signIn = authService.signIn as jest.Mock;

const fillIn = (email: string, password: string) => {
  fireEvent.changeText(screen.getByLabelText('Email'), email);
  fireEvent.changeText(screen.getByLabelText('Password'), password);
  fireEvent.press(screen.getByLabelText('Sign in'));
};

describe('Login screen', () => {
  beforeEach(() => jest.clearAllMocks());

  test('the demo card signs in with the demo account', async () => {
    renderScreen(<Login />);
    fireEvent.press(screen.getByLabelText('User demo account'));
    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith('donor@blooddono.demo', 'Demo123!'),
    );
  });

  test('stops an invalid email before it reaches the server', async () => {
    renderScreen(<Login />);
    fillIn('not-an-email', 'password1');
    expect(await screen.findByText('Please enter a valid email.')).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  test('says when the password is wrong', async () => {
    signIn.mockRejectedValueOnce(new Error('Invalid login credentials'));
    renderScreen(<Login />);
    fillIn('mona@example.com', 'password1');
    expect(await screen.findByText('Email or password is incorrect.')).toBeTruthy();
  });

  test('sends new people to the website to sign up', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    renderScreen(<Login />);
    fireEvent.press(await screen.findByText('New here? Create an account on the website'));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith('https://blooddono-two.vercel.app/register'),
    );
  });
});
