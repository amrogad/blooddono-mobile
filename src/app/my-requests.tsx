import { useState } from 'react';
import { View, Text, FlatList, ScrollView, ActivityIndicator, StyleSheet, Pressable, Alert, Linking } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import {
  updateDonationRequest,
  deleteDonationRequest,
  MyRequest,
  DonationStatus,
} from '@/services/donationService';
import { useMyRequests } from '@/hooks/useRequests';
import { BloodRoundel } from '@/components/BloodRoundel';
import { ErrorNotice } from '@/components/ErrorNotice';
import { StatusPill } from '@/components/Pills';
import { friendlyError } from '@/utils/errors';
import { placeName } from '@/utils/places';
import { formatNeededBy } from '@/utils/urgency';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';

const FILTERS: ('all' | DonationStatus)[] = ['all', 'pending', 'inprogress', 'done', 'canceled'];

export default function MyRequests() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'all' | DonationStatus>('all');

  const { data, isError, refetch } = useMyRequests();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['requests'] });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DonationStatus }) =>
      updateDonationRequest(id, { donation_status: status }),
    onSuccess: invalidate,
    onError: (e) => Alert.alert(t('myRequests.updateFailed'), friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteDonationRequest(id),
    onSuccess: invalidate,
    onError: (e) => Alert.alert(t('myRequests.deleteFailed'), friendlyError(e)),
  });

  const confirmCancel = (item: MyRequest) =>
    Alert.alert(t('myRequests.cancelTitle'), t('myRequests.cancelBody', { name: item.recipient_name }), [
      { text: t('myRequests.keepIt'), style: 'cancel' },
      { text: t('myRequests.cancelConfirm'), style: 'destructive', onPress: () => setStatus.mutate({ id: item.id, status: 'canceled' }) },
    ]);

  const confirmDelete = (item: MyRequest) =>
    Alert.alert(t('myRequests.deleteTitle'), t('myRequests.deleteBody'), [
      { text: t('myRequests.keepIt'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => remove.mutate(item.id) },
    ]);

  if (!data) {
    return (
      <View style={styles.center}>
        {isError ? <ErrorNotice onRetry={refetch} /> : <ActivityIndicator color={colors.primary} />}
      </View>
    );
  }

  if (data.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>{t('myRequests.emptyTitle')}</Text>
        <Text style={styles.emptyBody}>{t('myRequests.emptyBody')}</Text>
      </View>
    );
  }

  const filtered = filter === 'all' ? data : data.filter((r) => r.donation_status === filter);
  const busy = setStatus.isPending || remove.isPending;

  return (
    <View style={styles.screen}>
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.chip, active && styles.chipActive]}
                hitSlop={{ top: 8, bottom: 8 }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{t(`myRequests.filter.${f}`)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.filterEmpty}>{t('myRequests.filterEmpty')}</Text>}
        renderItem={({ item }) => (
          <MyRequestCard
            item={item}
            busy={busy}
            onView={() => router.push(`/request/${item.id}`)}
            onEdit={() => router.push(`/edit-request/${item.id}`)}
            onFulfill={() => setStatus.mutate({ id: item.id, status: 'done' })}
            onCancel={() => confirmCancel(item)}
            onDelete={() => confirmDelete(item)}
          />
        )}
      />
    </View>
  );
}

function MyRequestCard({
  item,
  busy,
  onView,
  onEdit,
  onFulfill,
  onCancel,
  onDelete,
}: {
  item: MyRequest;
  busy: boolean;
  onView: () => void;
  onEdit: () => void;
  onFulfill: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const active = item.donation_status === 'pending' || item.donation_status === 'inprogress';
  return (
    <View style={styles.card}>
      <Pressable onPress={onView} accessibilityRole="button" accessibilityLabel={t('myRequests.viewA11y', { name: item.recipient_name })}>
        <View style={styles.topRow}>
          <BloodRoundel group={item.blood_group} size={46} variant="tint" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.name} numberOfLines={1}>
              {item.recipient_name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {placeName(item.recipient_city, item.recipient_governorate)}
            </Text>
            <Text style={styles.meta}>{formatNeededBy(item.donation_date, item.donation_time)}</Text>
          </View>
          <StatusPill status={item.donation_status} />
        </View>
      </Pressable>

      {item.donation_status === 'inprogress' && item.donor_name ? (
        <View style={styles.donor}>
          <Text style={styles.donorName}>{t('myRequests.accepted', { name: item.donor_name })}</Text>
          {item.donor_email ? (
            <Text
              style={styles.donorEmail}
              onPress={() => Linking.openURL(`mailto:${item.donor_email}`)}
              accessibilityRole="link"
            >
              {item.donor_email}
            </Text>
          ) : null}
        </View>
      ) : null}

      {active ? (
        <>
          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [styles.outlineBtn, pressed && { opacity: 0.9 }]}
              onPress={onEdit}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('myRequests.editDetails')}
            >
              <Feather name="edit-3" size={14} color={colors.ink} />
              <Text style={styles.outlineText}>{t('myRequests.editDetails')}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.fulfill, pressed && { opacity: 0.9 }, busy && { opacity: 0.5 }]}
              onPress={onFulfill}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={t('myRequests.markFulfilled')}
            >
              <Feather name="check" size={15} color={colors.onInk} />
              <Text style={styles.fulfillText}>{t('myRequests.markFulfilled')}</Text>
            </Pressable>
          </View>
          <Pressable style={styles.link} onPress={onCancel} disabled={busy} accessibilityRole="button" accessibilityLabel={t('myRequests.cancelRequest')}>
            <Text style={styles.cancelLink}>{t('myRequests.cancelRequest')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable
            style={({ pressed }) => [styles.outlineBtn, styles.viewFull, pressed && { opacity: 0.9 }]}
            onPress={onView}
            accessibilityRole="button"
            accessibilityLabel={t('card.viewDetails')}
          >
            <Text style={styles.outlineText}>{t('card.viewDetails')}</Text>
          </Pressable>
          <Pressable style={styles.link} onPress={onDelete} disabled={busy} accessibilityRole="button" accessibilityLabel={t('myRequests.deleteA11y')}>
            <Text style={styles.deleteLink}>{t('common.delete')}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  emptyTitle: { ...type.h3, color: colors.ink },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: 'center' },
  filterBar: { borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.background },
  filterRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textBody },
  chipTextActive: { color: colors.onInk },
  filterEmpty: { ...type.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
  list: { padding: spacing.lg, gap: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 14,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  name: { ...type.title, color: colors.ink },
  meta: { ...type.small, color: colors.textMuted, marginTop: 1 },
  donor: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.control, backgroundColor: colors.surface },
  donorName: { ...type.small, fontFamily: fonts.semibold, color: colors.ink },
  donorEmail: { ...type.small, color: colors.primaryText, paddingVertical: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  outlineBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineText: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 13 },
  viewFull: { marginTop: spacing.md },
  fulfill: {
    flex: 1,
    height: 44,
    borderRadius: radius.control,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  fulfillText: { color: colors.onInk, fontFamily: fonts.bold, fontSize: 13 },
  link: { alignItems: 'center', paddingVertical: spacing.md, marginTop: 2 },
  cancelLink: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12.5 },
  deleteLink: { color: colors.error, fontFamily: fonts.semibold, fontSize: 12.5 },
});
