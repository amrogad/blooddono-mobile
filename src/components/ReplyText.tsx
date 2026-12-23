import { Text, type StyleProp, type TextStyle } from 'react-native';

import { fonts } from '@/constants/theme';

type Props = {
  text: string;
  style?: StyleProp<TextStyle>;
};

const EMPHASIS = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

// The assistant answers in simple markdown: bold, italic and lists. Bullets are
// replaced first, or "* item with *this*" would read as one italic run.
export function ReplyText({ text, style }: Props) {
  const clean = text
    .replace(/[ \t]+$/gm, '')
    .replace(/^[ \t]*[-*•][ \t]+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return (
    <Text style={style}>
      {clean.split(EMPHASIS).map((part, i) => {
        if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={i} style={{ fontFamily: fonts.bold }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
          return (
            <Text key={i} style={{ fontStyle: 'italic' }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}
