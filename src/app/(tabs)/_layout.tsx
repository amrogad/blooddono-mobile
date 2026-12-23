import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { fonts } from '@/constants/theme';
import { useTheme } from '@/providers/ThemeProvider';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function tab(title: string, active: IoniconName, inactive: IoniconName) {
  const TabBarIcon = ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  );
  return { title, tabBarIcon: TabBarIcon, tabBarAccessibilityLabel: title };
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        sceneStyle: { paddingTop: insets.top, backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab(t('tabs.requests'), 'water', 'water-outline')} />
      <Tabs.Screen name="create" options={tab(t('tabs.create'), 'add-circle', 'add-circle-outline')} />
      <Tabs.Screen name="donors" options={tab(t('tabs.donors'), 'search', 'search-outline')} />
      <Tabs.Screen name="assistant" options={tab(t('tabs.assistant'), 'sparkles', 'sparkles-outline')} />
      <Tabs.Screen name="profile" options={tab(t('tabs.profile'), 'person-circle', 'person-circle-outline')} />
    </Tabs>
  );
}
