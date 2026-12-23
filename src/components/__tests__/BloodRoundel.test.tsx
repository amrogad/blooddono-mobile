import { render, screen } from '@testing-library/react-native';

import { BloodRoundel } from '@/components/BloodRoundel';
import { ThemeProvider } from '@/providers/ThemeProvider';

// At a large system font "AB+" wrapped inside the badge and only "AB" was visible.
test('the badge keeps its text size, so the plus or minus is never cut off', () => {
  render(
    <ThemeProvider>
      <BloodRoundel group="AB+" />
    </ThemeProvider>,
  );
  expect(screen.getByText('AB+').props.allowFontScaling).toBe(false);
});
