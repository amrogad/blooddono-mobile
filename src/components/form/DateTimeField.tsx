import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import { Field, makeFieldStyles } from '@/components/form/Field';
import { useThemedStyles } from '@/providers/ThemeProvider';

type Props = {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  text: string;
  onChange: (value: Date) => void;
};

export function DateTimeField({ label, mode, value, text, onChange }: Props) {
  const { styles } = useThemedStyles(makeFieldStyles);
  const [open, setOpen] = useState(false);

  return (
    <Field label={label}>
      <Pressable
        style={styles.input}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${text}`}
      >
        <Text style={styles.inputText}>{text}</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={value}
          mode={mode}
          minimumDate={mode === 'date' ? new Date() : undefined}
          onValueChange={(_event, picked) => {
            setOpen(false);
            onChange(picked);
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
    </Field>
  );
}
