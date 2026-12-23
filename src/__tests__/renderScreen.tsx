import type { ReactElement } from 'react';
import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { AuthProvider } from '@/providers/AuthProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';

export function renderScreen(screen: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const withProviders = (element: ReactElement) => (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>{element}</AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
  const view = render(withProviders(screen));
  return { ...view, rerender: (element: ReactElement) => view.rerender(withProviders(element)) };
}
