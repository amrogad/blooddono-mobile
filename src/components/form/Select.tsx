import { View } from 'react-native';
import { Picker } from '@react-native-picker/picker';

import { makeFieldStyles } from '@/components/form/Field';
import { useThemedStyles } from '@/providers/ThemeProvider';

export type SelectProps = {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
};

type Props = SelectProps & {
  options: { label: string; value: string }[];
  enabled?: boolean;
};

export function Select({ value, placeholder, onChange, options, enabled }: Props) {
  const { colors, styles } = useThemedStyles(makeFieldStyles);
  return (
    <View style={styles.picker}>
      <Picker
        selectedValue={value}
        onValueChange={onChange}
        enabled={enabled}
        dropdownIconColor={colors.textMuted}
        style={{ color: colors.ink }}
      >
        <Picker.Item label={placeholder} value="" />
        {options.map((option) => (
          <Picker.Item key={option.value} {...option} />
        ))}
      </Picker>
    </View>
  );
}
