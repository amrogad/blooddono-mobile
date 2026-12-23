import { useState } from 'react';
import {
  View,
  Text,
  Switch,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { updateProfile, uploadAvatar, type Profile } from '@/services/profileService';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from '@/components/Avatar';
import { ErrorNotice } from '@/components/ErrorNotice';
import { BloodGroupSelect } from '@/components/form/BloodGroupSelect';
import { Field, TextField } from '@/components/form/Field';
import { CitySelect, GovernorateSelect } from '@/components/form/PlaceSelects';
import { spacing, radius, fonts, type } from '@/constants/theme';
import type { ThemeColors } from '@/constants/theme';
import { useThemedStyles } from '@/providers/ThemeProvider';
import { friendlyError } from '@/utils/errors';

export default function ProfileEdit() {
  const userId = useAuth().session?.user.id;
  const { data: profile, isError, refetch } = useProfile(userId);
  const { colors, styles } = useThemedStyles(makeStyles);

  if (userId && profile) return <ProfileForm userId={userId} profile={profile} />;
  return (
    <View style={styles.center}>
      {isError ? <ErrorNotice onRetry={refetch} /> : <ActivityIndicator color={colors.primary} />}
    </View>
  );
}

function ProfileForm({ userId, profile }: { userId: string; profile: Profile }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, styles } = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  const [displayName, setDisplayName] = useState(profile.display_name ?? '');
  const [bloodGroup, setBloodGroup] = useState(profile.blood_group ?? '');
  const [governorate, setGovernorate] = useState(profile.governorate ?? '');
  const [city, setCity] = useState(profile.city ?? '');
  const [searchable, setSearchable] = useState(profile.is_searchable);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('profileEdit.permTitle'), t('profileEdit.permBody'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) setPhotoUri(result.assets[0].uri);
  };

  const handleSave = async () => {
    setError(null);
    if (!displayName.trim()) return setError(t('validation.displayName'));
    setSaving(true);
    try {
      const photo_url = photoUri ? await uploadAvatar(userId, photoUri) : undefined;
      await updateProfile(userId, {
        display_name: displayName.trim(),
        blood_group: bloodGroup || null,
        governorate: governorate || null,
        city: city || null,
        is_searchable: searchable,
        ...(photo_url ? { photo_url } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['profile', userId] });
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
      <View style={styles.avatarSection}>
        <Avatar uri={photoUri ?? profile.photo_url} size={96} />
        <Pressable onPress={pickImage} hitSlop={12} accessibilityRole="button">
          <Text style={styles.changePhoto}>{t('profileEdit.changePhoto')}</Text>
        </Pressable>
      </View>

      <TextField
        label={t('profileEdit.displayName')}
        placeholder={t('profileEdit.namePlaceholder')}
        value={displayName}
        onChangeText={setDisplayName}
      />
      <Field label={t('profileEdit.bloodGroup')}>
        <BloodGroupSelect
          value={bloodGroup}
          placeholder={t('profileEdit.selectBloodGroup')}
          onChange={setBloodGroup}
        />
      </Field>
      <Field label={t('create.governorate')}>
        <GovernorateSelect
          value={governorate}
          placeholder={t('create.selectGovernorate')}
          onChange={(value) => {
            setGovernorate(value);
            setCity('');
          }}
        />
      </Field>
      <Field label={t('create.city')}>
        <CitySelect
          governorate={governorate}
          value={city}
          placeholder={t('create.selectCity')}
          onChange={setCity}
        />
      </Field>

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchLabel}>{t('profileEdit.searchable')}</Text>
          <Text style={styles.switchHint}>{t('profileEdit.searchableHint')}</Text>
        </View>
        <Switch
          value={searchable}
          onValueChange={setSearchable}
          accessibilityLabel={t('profileEdit.searchable')}
          trackColor={{ false: colors.borderStrong, true: colors.primary }}
          thumbColor={colors.onPrimary}
        />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={({ pressed }) => [styles.save, pressed && { opacity: 0.9 }, saving && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel={t('profileEdit.saveA11y')}
      >
        {saving ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.saveText}>{t('common.save')}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    screen: { backgroundColor: colors.background },
    container: { padding: spacing.xl, gap: spacing.sm },
    avatarSection: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
    changePhoto: { ...type.bodyBold, color: colors.primaryText },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.lg,
      gap: spacing.md,
    },
    switchLabel: { ...type.bodyBold, color: colors.ink },
    switchHint: { ...type.small, color: colors.textMuted },
    error: { color: colors.error, fontFamily: fonts.medium, fontSize: 13, marginTop: spacing.sm },
    save: {
      height: 52,
      borderRadius: radius.card,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.lg,
    },
    saveText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 16 },
  });
