import { useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, StyleSheet, I18nManager } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { createDonationRequest, type RequestFields } from '@/services/donationService';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/hooks/useProfile';
import { DateTimeField } from '@/components/form/DateTimeField';
import { Field, TextField } from '@/components/form/Field';
import { HospitalFields } from '@/components/form/HospitalFields';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';
import { friendlyError } from '@/utils/errors';
import { requestError } from '@/utils/validation';
import { BLOOD_GROUPS, compatibleDonorsFor } from '@/utils/bloodCompat';
import { formatDay, localDate, localTime, requestDateTime } from '@/utils/urgency';

const WHO_FOR = ['me', 'family', 'other'] as const;
const STEPS = 3;

const emptyForm = (): RequestFields => {
  const soon = new Date(Date.now() + 60 * 60 * 1000);
  return {
    recipient_name: '',
    recipient_governorate: '',
    recipient_city: '',
    hospital_name: '',
    full_address: '',
    blood_group: '',
    donation_date: localDate(soon),
    donation_time: localTime(soon),
    request_message: '',
  };
};

// The draft arrives in the route, so any link can put anything in it.
const readDraft = (draft?: string): RequestFields | null => {
  try {
    return draft ? { ...emptyForm(), ...JSON.parse(draft) } : null;
  } catch {
    return null;
  }
};

export default function Create() {
  const router = useRouter();
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  const [posted, setPosted] = useState(0);

  // The tab stays mounted, so the key is what clears the form after a post and
  // loads the next draft the assistant hands over.
  return (
    <CreateForm
      key={`${posted}${draft}`}
      draft={readDraft(draft)}
      onPosted={() => {
        router.setParams({ draft: undefined });
        setPosted((n) => n + 1);
        router.replace('/');
      }}
    />
  );
}

function CreateForm({ draft, onPosted }: { draft: RequestFields | null; onPosted: () => void }) {
  const queryClient = useQueryClient();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data: profile } = useProfile(session?.user.id);

  const [step, setStep] = useState(draft ? 2 : 1);
  const [whoFor, setWhoFor] = useState<string | null>(draft ? 'other' : null);
  const [form, setForm] = useState(() => draft ?? emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (patch: Partial<RequestFields>) => setForm((current) => ({ ...current, ...patch }));
  const neededAt = requestDateTime(form.donation_date, form.donation_time);

  const selectWhoFor = (w: string) => {
    setWhoFor(w);
    if (w === 'me') update({ recipient_name: profile?.display_name ?? '' });
  };

  const canNext =
    step === 1
      ? !!form.recipient_name.trim() && !!form.blood_group
      : step === 2
        ? !!form.recipient_governorate &&
          !!form.recipient_city &&
          !!form.hospital_name.trim() &&
          !!form.full_address.trim()
        : true;

  const goBack = () => {
    setError(null);
    setStep(step - 1);
  };

  const goNext = () => {
    setError(null);
    if (step < STEPS) return setStep(step + 1);
    handleCreate();
  };

  const handleCreate = async () => {
    if (!session) return;
    const invalid = requestError(form);
    if (invalid) return setError(invalid);
    setSubmitting(true);
    try {
      await createDonationRequest({
        ...form,
        requester_id: session.user.id,
        requester_name: profile?.display_name ?? '',
        requester_email: session.user.email ?? '',
      });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      onPosted();
    } catch (err) {
      setError(friendlyError(err));
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          {step > 1 ? (
            <Pressable style={styles.iconBtn} onPress={goBack} accessibilityRole="button" accessibilityLabel={t('create.back')}>
              <Feather name={I18nManager.isRTL ? 'chevron-right' : 'chevron-left'} size={20} color={colors.ink} />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.headerTitle}>{t('create.headerTitle')}</Text>
        <Text style={styles.headerStep}>{t('create.stepOf', { step, total: STEPS })}</Text>
      </View>
      <View style={styles.progress}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={[styles.progressSeg, i <= step && styles.progressSegOn]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step === 1 && (
          <>
            <Text style={styles.stepTitle}>{t('create.step1Title')}</Text>
            <Text style={styles.stepSub}>{t('create.step1Sub')}</Text>

            <Field label={t('create.whoForLabel')}>
              <View style={styles.chipRow}>
                {WHO_FOR.map((w) => (
                  <Pressable
                    key={w}
                    onPress={() => selectWhoFor(w)}
                    style={[styles.whoChip, whoFor === w && styles.whoChipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: whoFor === w }}
                  >
                    <Text style={[styles.whoChipText, whoFor === w && styles.whoChipTextOn]}>{t(`create.whoFor.${w}`)}</Text>
                  </Pressable>
                ))}
              </View>
            </Field>

            <TextField
              label={t('create.patientName')}
              placeholder={t('create.fullNamePlaceholder')}
              value={form.recipient_name}
              onChangeText={(recipient_name) => update({ recipient_name })}
            />

            <Field label={t('create.bloodTypeLabel')}>
              <View style={styles.grid}>
                {BLOOD_GROUPS.map((g) => {
                  const on = form.blood_group === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => update({ blood_group: g })}
                      style={[styles.tile, on && styles.tileOn]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[styles.tileText, on && styles.tileTextOn]}>{g}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Field>
            {form.blood_group ? (
              <View style={styles.hint}>
                <Feather name="info" size={14} color={colors.primaryText} style={{ marginTop: 1 }} />
                <Text style={styles.hintText}>
                  {t('create.compatHint', {
                    group: form.blood_group,
                    donors: compatibleDonorsFor(form.blood_group).join(', '),
                  })}
                </Text>
              </View>
            ) : null}
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.stepTitle}>{t('create.step2Title')}</Text>
            <Text style={styles.stepSub}>{t('create.step2Sub')}</Text>

            <HospitalFields form={form} onChange={update} />
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.stepTitle}>{t('create.step3Title')}</Text>
            <Text style={styles.stepSub}>{t('create.step3Sub')}</Text>

            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <DateTimeField
                  label={t('create.date')}
                  mode="date"
                  value={neededAt}
                  text={formatDay(form.donation_date, form.donation_time)}
                  onChange={(d) => update({ donation_date: localDate(d) })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <DateTimeField
                  label={t('create.time')}
                  mode="time"
                  value={neededAt}
                  text={form.donation_time}
                  onChange={(d) => update({ donation_time: localTime(d) })}
                />
              </View>
            </View>

            <TextField
              label={t('create.message')}
              placeholder={t('create.messagePlaceholder')}
              value={form.request_message}
              onChangeText={(request_message) => update({ request_message })}
              multiline
            />
          </>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [
            styles.continue,
            (!canNext || submitting) && { opacity: 0.5 },
            pressed && { opacity: 0.9 },
          ]}
          onPress={goNext}
          disabled={!canNext || submitting}
          accessibilityRole="button"
          accessibilityLabel={step < STEPS ? t('create.continue') : t('create.post')}
        >
          {submitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <>
              <Text style={styles.continueText}>{step < STEPS ? t('create.continue') : t('create.post')}</Text>
              {step < STEPS ? <Feather name={I18nManager.isRTL ? 'arrow-left' : 'arrow-right'} size={16} color={colors.onPrimary} /> : null}
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    headerSide: { flex: 1 },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.control,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: { ...type.title, color: colors.ink },
    headerStep: { ...type.small, color: colors.textMuted, fontFamily: fonts.medium, flex: 1, textAlign: I18nManager.isRTL ? 'left' : 'right' },
    progress: { flexDirection: 'row', gap: 5, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
    progressSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surface },
    progressSegOn: { backgroundColor: colors.primary },
    body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
    stepTitle: { ...type.h2, color: colors.ink },
    stepSub: { ...type.small, color: colors.textMuted, marginBottom: spacing.md },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    whoChip: {
      height: 38,
      paddingHorizontal: 15,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.card,
      justifyContent: 'center',
    },
    whoChipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
    whoChipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textBody },
    whoChipTextOn: { color: colors.onInk },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tile: {
      flexGrow: 1,
      flexBasis: '22%',
      minHeight: 58,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileOn: { backgroundColor: colors.primary, borderColor: colors.primary },
    tileText: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.textBody },
    tileTextOn: { color: colors.onPrimary },
    hint: {
      flexDirection: 'row',
      gap: 8,
      padding: 12,
      marginTop: spacing.md,
      borderRadius: 12,
      backgroundColor: colors.crimsonTint,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    hintText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textBody },
    dateRow: { flexDirection: 'row', gap: spacing.md },
    error: { color: colors.error, fontFamily: fonts.medium, fontSize: 13, marginTop: spacing.md },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    continue: {
      height: 50,
      borderRadius: radius.card,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    continueText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 15 },
  });
