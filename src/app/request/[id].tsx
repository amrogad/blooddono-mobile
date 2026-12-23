import type { ReactNode } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, StyleSheet, Alert, I18nManager } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WebView } from 'react-native-webview';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { acceptRequest, getRequestDetails } from '@/services/donationService';
import { geocodeHospital } from '@/services/geocodeService';
import { useLocation } from '@/hooks/useLocation';
import { useProfile } from '@/hooks/useProfile';
import { useMyRequests, useRequestDetails } from '@/hooks/useRequests';
import { useAuth } from '@/providers/AuthProvider';
import { canDonate } from '@/utils/bloodCompat';
import { distanceKm } from '@/utils/distance';
import { friendlyError } from '@/utils/errors';
import { mapHtml } from '@/utils/mapHtml';
import { localizeCity, placeName } from '@/utils/places';
import { getUrgency, formatNeededBy } from '@/utils/urgency';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';
import { BloodRoundel } from '@/components/BloodRoundel';
import { ErrorNotice } from '@/components/ErrorNotice';
import { UrgencyPill, StatusPill } from '@/components/Pills';

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { data: profile } = useProfile(session?.user.id);
  const { data: mine } = useMyRequests();
  const { coords: me } = useLocation();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  const { data, isPending, isError, refetch } = useRequestDetails(id);

  const {
    data: hospital,
    isFetching: geocoding,
    error: geoError,
  } = useQuery({
    queryKey: ['geocode', data?.hospital_name, data?.recipient_city, data?.recipient_governorate],
    queryFn: () => geocodeHospital(data!),
    enabled: !!data,
    staleTime: 1000 * 60 * 60 * 24,
    retry: 1,
  });

  const accept = useMutation({
    mutationFn: async () => {
      // The screen may have been open for a while, and accepting a request that
      // is already taken would look like it worked.
      const latest = await getRequestDetails(id);
      if (latest?.donation_status !== 'pending') return false;
      await acceptRequest(id);
      return true;
    },
    onError: (error) => Alert.alert(t('detail.acceptFailed'), friendlyError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['requests'] }),
  });

  if (!data) {
    return (
      <View style={styles.center}>
        {isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : isError ? (
          <ErrorNotice onRetry={refetch} />
        ) : (
          <Text style={styles.rowValue}>{t('detail.notFound')}</Text>
        )}
      </View>
    );
  }

  const isOpen = data.donation_status === 'pending';
  const urgency = getUrgency(data.donation_date, data.donation_time);
  const critical = urgency.level === 'critical' || urgency.level === 'pastdue';
  const distance =
    hospital && me ? distanceKm(me.latitude, me.longitude, hospital.latitude, hospital.longitude) : null;
  const myGroup = profile?.blood_group;

  const confirmAccept = () =>
    Alert.alert(t('detail.confirmTitle'), t('detail.confirmBody'), [
      { text: t('detail.notNow'), style: 'cancel' },
      { text: t('card.canDonate'), onPress: () => accept.mutate() },
    ]);

  const openMap = () => {
    if (!hospital) return;
    const address = [data.hospital_name, data.full_address, data.recipient_city, data.recipient_governorate];
    router.push({
      pathname: '/map',
      params: {
        lat: hospital.latitude,
        lng: hospital.longitude,
        label: hospital.exact ? data.hospital_name : localizeCity(data.recipient_city),
        destination: hospital.exact ? `${hospital.latitude},${hospital.longitude}` : address.join(', '),
      },
    });
  };

  // Shown in place of the "I can donate" button.
  const note = () => {
    if (accept.data) return t('detail.accepted');
    if (mine?.some((request) => request.id === id))
      return (
        <>
          {t('detail.own')}{' '}
          <Link href="/my-requests" style={styles.noteLink}>
            {t('detail.manage')}
          </Link>
        </>
      );
    if (!isOpen) return t([`detail.closed.${data.donation_status}`, 'detail.closed.default']);
    if (myGroup && !canDonate(myGroup, data.blood_group))
      return t('detail.incompatible', { mine: myGroup, theirs: data.blood_group });
    return null;
  };
  const closedNote = note();

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <BloodRoundel group={data.blood_group} size={52} variant={critical ? 'solid' : 'tint'} />
        <View style={styles.heroInfo}>
          <View style={styles.heroTitleRow}>
            <Text style={styles.name} numberOfLines={1}>
              {data.recipient_name}
            </Text>
            {isOpen ? <UrgencyPill level={urgency.level} /> : <StatusPill status={data.donation_status} />}
          </View>
          <Text style={styles.heroSub}>
            {t('detail.needs', { group: data.blood_group, when: formatNeededBy(data.donation_date, data.donation_time) })}
          </Text>
        </View>
      </View>

      <View style={styles.mapWrap}>
        {hospital ? (
          <Pressable
            onPress={openMap}
            accessibilityRole="button"
            accessibilityLabel={t('detail.expandA11y')}
          >
            <View pointerEvents="none">
              <WebView
                key={me ? 'route' : 'hospital'}
                style={styles.map}
                originWhitelist={['*']}
                scrollEnabled={false}
                source={{ html: mapHtml(hospital, me, data.hospital_name, false) }}
              />
            </View>
            {distance != null ? (
              <View style={styles.distanceChip}>
                <Feather name="map-pin" size={11} color={colors.primaryText} />
                <Text style={styles.distanceChipText}>{t('detail.kmFromYou', { km: distance.toFixed(1) })}</Text>
              </View>
            ) : null}
            <View style={styles.expandHint}>
              <Text style={styles.expandHintText}>{t('detail.tapExpand')}</Text>
            </View>
          </Pressable>
        ) : (
          <View style={[styles.map, styles.mapPlaceholder]}>
            {geocoding ? <ActivityIndicator color={colors.primary} /> : null}
            <Text style={styles.mapPlaceholderText}>
              {geocoding
                ? t('detail.locating')
                : geoError
                  ? t('detail.mapError')
                  : t('detail.mapNotFound')}
            </Text>
          </View>
        )}
      </View>
      {hospital && !hospital.exact ? (
        <Text style={styles.rowMeta}>
          {t('detail.approximate', { place: localizeCity(data.recipient_city) })}
        </Text>
      ) : null}

      <View style={styles.card}>
        <Row icon="home">
          <Text style={styles.rowValue}>{data.hospital_name}</Text>
          <Text style={styles.rowMeta}>{data.full_address}</Text>
        </Row>
        <Row icon="clock" divider>
          <Text style={[styles.rowValue, critical && { color: colors.primaryText }]}>
            {formatNeededBy(data.donation_date, data.donation_time)}
          </Text>
          <Text style={styles.rowMeta}>{placeName(data.recipient_city, data.recipient_governorate)}</Text>
        </Row>
        {data.request_message ? (
          <Row icon="message-circle" divider>
            <Text style={styles.message}>“{data.request_message}”</Text>
          </Row>
        ) : null}
      </View>

      {closedNote ? (
        <View style={styles.closedNote}>
          <Text style={styles.closedNoteText}>{closedNote}</Text>
        </View>
      ) : null}
      {!closedNote || accept.data ? (
        <View style={styles.ctaRow}>
          {closedNote ? null : (
            <Pressable
              style={({ pressed }) => [styles.donate, pressed && { opacity: 0.9 }, accept.isPending && { opacity: 0.6 }]}
              onPress={confirmAccept}
              disabled={accept.isPending}
              accessibilityRole="button"
              accessibilityLabel={t('card.canDonate')}
            >
              {accept.isPending ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.donateText}>{t('card.canDonate')}</Text>
              )}
            </Pressable>
          )}
          {hospital ? (
            <Pressable
              style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.9 }]}
              onPress={openMap}
              accessibilityRole="button"
              accessibilityLabel={t('detail.directions')}
            >
              <Feather name={I18nManager.isRTL ? 'corner-up-left' : 'corner-up-right'} size={16} color={colors.ink} />
              <Text style={styles.secondaryText}>{t('detail.directions')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

function Row({
  icon,
  children,
  divider,
}: {
  icon: keyof typeof Feather.glyphMap;
  children: ReactNode;
  divider?: boolean;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  return (
    <View style={[styles.row, divider && styles.rowDivider]}>
      <Feather name={icon} size={16} color={colors.textMuted} style={styles.rowIcon} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroInfo: { flex: 1, minWidth: 0 },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontFamily: fonts.display, fontSize: 20, color: colors.ink, letterSpacing: -0.4, flexShrink: 1 },
  heroSub: { ...type.small, color: colors.textMuted, marginTop: 3 },
  mapWrap: { borderRadius: radius.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  map: { width: '100%', height: 200 },
  distanceChip: {
    position: 'absolute',
    top: spacing.sm,
    start: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    shadowColor: '#211416',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  distanceChipText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.ink },
  expandHint: {
    position: 'absolute',
    bottom: spacing.sm,
    end: spacing.sm,
    backgroundColor: 'rgba(33,20,22,0.72)',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  expandHintText: { color: colors.onPrimary, fontFamily: fonts.semibold, fontSize: 11 },
  mapPlaceholder: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 8 },
  mapPlaceholderText: { ...type.body, color: colors.textMuted },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: 14 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: { marginTop: 1 },
  rowValue: { ...type.bodyBold, color: colors.ink },
  rowMeta: { ...type.small, color: colors.textMuted, marginTop: 2 },
  message: { ...type.body, color: colors.textBody, lineHeight: 22 },
  ctaRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  donate: {
    flex: 1.6,
    height: 52,
    borderRadius: radius.card,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donateText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 16 },
  secondary: {
    flex: 1,
    height: 52,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryText: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 14 },
  closedNote: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  closedNoteText: { ...type.body, color: colors.textBody, textAlign: 'center' },
  noteLink: { fontFamily: fonts.semibold, color: colors.primaryText },
});
