import { useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { searchDonors } from '@/services/profileService';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from '@/components/Avatar';
import { BloodRoundel } from '@/components/BloodRoundel';
import { ErrorNotice } from '@/components/ErrorNotice';
import { CitySelect, GovernorateSelect } from '@/components/form/PlaceSelects';
import { BLOOD_GROUPS, compatibleDonorsFor } from '@/utils/bloodCompat';
import { placeName } from '@/utils/places';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';

export default function FindDonors() {
  const { session } = useAuth();
  const { data: profile } = useProfile(session?.user.id);
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  const [bloodGroup, setBloodGroup] = useState('');
  // Starts with the user's own city, until they pick another place.
  const [picked, setPicked] = useState<{ governorate: string; city: string } | null>(null);
  const governorate = picked ? picked.governorate : (profile?.governorate ?? '');
  const city = picked ? picked.city : (profile?.city ?? '');

  const enabled = !!bloodGroup && !!governorate && !!city;

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['donors', bloodGroup, governorate, city],
    queryFn: () => searchDonors(bloodGroup, governorate, city),
    enabled,
    placeholderData: keepPreviousData,
  });

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>{t('donors.title')}</Text>
      <Text style={styles.subtitle}>{t('donors.subtitle')}</Text>

      <View style={styles.roundelRow}>
        {BLOOD_GROUPS.map((g) => {
          const on = bloodGroup === g;
          return (
            <Pressable
              key={g}
              onPress={() => setBloodGroup(on ? '' : g)}
              style={[styles.rTile, on && styles.rTileOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.rTileText, on && styles.rTileTextOn]} maxFontSizeMultiplier={1.4}>
                {g}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {bloodGroup ? (
        <View style={styles.strip}>
          <BloodRoundel group={bloodGroup} size={30} variant="tint" />
          <Text style={styles.stripText}>
            {t('donors.safeFor', { group: bloodGroup, donors: compatibleDonorsFor(bloodGroup).join(', ') })}
          </Text>
        </View>
      ) : null}

      <GovernorateSelect
        value={governorate}
        placeholder={t('donors.governorate')}
        onChange={(value) => setPicked({ governorate: value, city: '' })}
      />
      <CitySelect
        governorate={governorate}
        value={city}
        placeholder={t('donors.city')}
        onChange={(value) => setPicked({ governorate, city: value })}
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={enabled ? (data ?? []) : []}
        keyExtractor={(d) => d.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={styles.donor}>
            <Avatar uri={item.photo_url} size={44} />
            <View style={styles.donorText}>
              <Text style={styles.donorName} numberOfLines={1}>
                {item.display_name ?? t('donors.anonymous')}
              </Text>
              <Text style={styles.donorMeta} numberOfLines={1}>
                {placeName(item.city, item.governorate)}
              </Text>
            </View>
            <BloodRoundel group={item.blood_group} size={38} variant="tint" />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.state}>
            {!enabled ? (
              <Text style={styles.stateText}>{t('donors.emptyPrompt')}</Text>
            ) : isFetching ? (
              <ActivityIndicator color={colors.primary} />
            ) : isError ? (
              <ErrorNotice onRetry={refetch} />
            ) : (
              <Text style={styles.stateText}>{t('donors.emptyResults')}</Text>
            )}
          </View>
        }
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  listContent: { paddingBottom: spacing.xl },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  title: { ...type.h1, color: colors.ink },
  subtitle: { ...type.small, color: colors.textMuted },
  roundelRow: { flexDirection: 'row', gap: 6, marginTop: spacing.sm },
  rTile: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rTileOn: { backgroundColor: colors.primary },
  rTileText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.textBody },
  rTileTextOn: { color: colors.onPrimary },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.crimsonTint,
  },
  stripText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.textBody },
  donor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: colors.card,
  },
  donorText: { flex: 1, minWidth: 0 },
  donorName: { ...type.bodyBold, color: colors.ink },
  donorMeta: { ...type.small, color: colors.textMuted },
  state: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  stateText: { ...type.body, color: colors.textMuted, textAlign: 'center' },
});
