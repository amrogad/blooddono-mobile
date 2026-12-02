import { render, screen } from '@testing-library/react-native';

import { ReplyText } from '@/components/ReplyText';
import { fonts } from '@/constants/theme';

describe('ReplyText', () => {
  it('bolds the donor count instead of printing the asterisks', () => {
    render(<ReplyText text="There are **3 donors** in Nasr City." />);
    expect(screen.getByText('3 donors')).toHaveStyle({ fontFamily: fonts.bold });
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  it('italicises single-asterisk emphasis', () => {
    render(<ReplyText text="Eat first. *Drink water too.*" />);
    expect(screen.getByText('Drink water too.')).toHaveStyle({ fontStyle: 'italic' });
  });

  // A real reply to "I want to create a request": markdown bullets with the
  // trailing double spaces markdown uses for a line break.
  it('turns markdown bullets into bullet points and drops trailing spaces', () => {
    render(<ReplyText text={'I need:\n\n- His name  \n* Blood group  \n\n\n\nThen I can draft it.'} />);
    expect(
      screen.getByText('I need:\n\n• His name\n• Blood group\n\nThen I can draft it.'),
    ).toBeTruthy();
  });

  it('keeps a bullet with emphasis inside it as a bullet', () => {
    render(<ReplyText text={'* Bring your *ID card*'} />);
    expect(screen.getByText('ID card')).toHaveStyle({ fontStyle: 'italic' });
    expect(screen.getByText(/^• Bring your/)).toBeTruthy();
  });

  it('leaves numbered lists and plain text alone', () => {
    const text = '1. Name\n2. Blood group';
    render(<ReplyText text={text} />);
    expect(screen.getByText(text)).toBeTruthy();
  });
});
