import { useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { updateDonationRequest, type RequestDetails } from '@/services/donationService';
import { ErrorNotice } from '@/components/ErrorNotice';
import { BloodGroupSelect } from '@/components/form/BloodGroupSelect';
import { DateTimeField } from '@/components/form/DateTimeField';
import { Field, TextField } from '@/components/form/Field';
import { HospitalFields } from '@/components/form/HospitalFields';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useRequestDetails } from '@/hooks/useRequests';
import { useThemedStyles } from '@/providers/ThemeProvider';
import { friendlyError } from '@/utils/errors';
import { formatDay, localDate, localTime, requestDateTime } from '@/utils/urgency';
import { requestError } from '@/utils/validation';

export default function EditRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useRequestDetails(id);

  if (data) return <EditForm request={data} />;
  return (
    <View style={styles.center}>
      {isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : isError ? (
        <ErrorNotice onRetry={refetch} />
      ) : (
        <Text style={styles.bodyText}>{t('detail.notFound')}</Text>
      )}
    </View>
  );
}

function EditForm({ request }: { request: RequestDetails }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  const { id, donation_status: _status, ...fields } = request;
  const [form, setForm] = useState(fields);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (patch: Partial<typeof fields>) => setForm((current) => ({ ...current, ...patch }));
  const neededAt = requestDateTime(form.donation_date, form.donation_time);

  const handleSave = async () => {
    setError(null);
    const invalid = requestError(form);
    if (invalid) return setError(invalid);
    setSaving(true);
    try {
      await updateDonationRequest(id, form);
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      router.back();
    } catch (err) {
      setError(friendlyError(err));
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.pageTitle}>{t('editRequest.title')}</Text>
      <Text style={styles.pageSubtitle}>{t('editRequest.subtitle')}</Text>

      <TextField
        label={t('editRequest.recipientName')}
        placeholder={t('create.fullNamePlaceholder')}
        value={form.recipient_name}
        onChangeText={(recipient_name) => update({ recipient_name })}
      />
      <HospitalFields form={form} onChange={update} />
      <Field label={t('editRequest.bloodGroup')}>
        <BloodGroupSelect
          value={form.blood_group}
          placeholder={t('editRequest.selectBloodGroup')}
          onChange={(blood_group) => update({ blood_group })}
        />
      </Field>
      <DateTimeField
        label={t('create.date')}
        mode="date"
        value={neededAt}
        text={formatDay(form.donation_date, form.donation_time)}
        onChange={(d) => update({ donation_date: localDate(d) })}
      />
      <DateTimeField
        label={t('create.time')}
        mode="time"
        value={neededAt}
        text={localTime(neededAt)}
        onChange={(d) => update({ donation_time: localTime(d) })}
      />
      <TextField
        label={t('create.message')}
        placeholder={t('create.messagePlaceholder')}
        value={form.request_message}
        onChangeText={(request_message) => update({ request_message })}
        multiline
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={({ pressed }) => [
          styles.submit,
          pressed && { opacity: 0.9 },
          saving && { opacity: 0.6 },
        ]}
        onPress={handleSave}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel={t('editRequest.save')}
      >
        {saving ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.submitText}>{t('editRequest.save')}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    bodyText: { ...type.body, color: colors.ink },
    screen: { backgroundColor: colors.background },
    container: { padding: spacing.xl },
    pageTitle: { ...type.h2, color: colors.ink },
    pageSubtitle: { ...type.small, color: colors.textMuted, marginTop: spacing.md, marginBottom: spacing.sm },
    error: { color: colors.error, fontFamily: fonts.medium, fontSize: 13, marginTop: spacing.md },
    submit: {
      height: 52,
      borderRadius: radius.card,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.xl,
    },
    submitText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 16 },
  });
