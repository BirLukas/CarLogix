import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation';
import { useAuth } from '../context/AuthContext';
import { ACCENT_PALETTES, AccentPaletteId } from '../constants/theme';
import { ThemePreference, useTheme } from '../context/ThemeContext';
import { useOBD } from '../context/OBDContext';
import { TelemetrySource } from '../services/obd';
import { BrandLogo, VectorMeshBackground } from '../components';

type SettingsNavProp = NativeStackNavigationProp<RootStackParamList>;

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  {
    value: 'system',
    label: 'Výchozí dle systému',
    description: 'Automaticky se přizpůsobí nastavení vašeho zařízení',
    icon: 'phone-portrait-outline',
  },
  {
    value: 'dark',
    label: 'Tmavý režim',
    description: 'Neonový tmavý vzhled šetrný k očím v noci',
    icon: 'moon-outline',
  },
  {
    value: 'light',
    label: 'Světlý režim',
    description: 'Vysoký kontrast pro čitelnost na přímém slunci',
    icon: 'sunny-outline',
  },
];

export const SettingsScreen: React.FC = () => {
  const {
    isDark,
    theme,
    themePreference,
    setThemePreference,
    accentPalette,
    setAccentPalette,
  } = useTheme();
  const navigation = useNavigation<SettingsNavProp>();
  const { user, signOut } = useAuth();
  const { source, status, savedAdapter, setSource } = useOBD();

  const [isMechanicMode, setIsMechanicMode] = useState(user?.isMechanic || false);
  const [workshopName, setWorkshopName] = useState(user?.workshopName || 'Autoservis Černík');
  const [isThemeExpanded, setIsThemeExpanded] = useState(false);
  const [isAccentExpanded, setIsAccentExpanded] = useState(false);

  const activePaletteMeta =
    ACCENT_PALETTES.find((p) => p.id === accentPalette) ?? ACCENT_PALETTES[0];

  const handleSelectTelemetrySource = async (nextSource: TelemetrySource) => {
    if (nextSource === source) return;
    await setSource(nextSource);
  };

  const getThemeSubtitle = () => {
    if (themePreference === 'system') {
      return `Výchozí dle systému (${isDark ? 'Tmavý' : 'Světlý'})`;
    }
    return themePreference === 'dark' ? 'Tmavý režim (manuálně)' : 'Světlý režim (manuálně)';
  };

  const handleToggleMechanic = (val: boolean) => {
    setIsMechanicMode(val);
    Alert.alert(
      val ? 'Režim dílny aktivován' : 'Osobní režim aktivován',
      val
        ? 'Nyní můžete zapisovat servisní úkony jako ověřený mechanik a spravovat klientská vozidla.'
        : 'Přepnuto do běžného režimu řidiče.'
    );
  };

  const handleSignOut = () => {
    Alert.alert('Odhlášení', 'Opravdu se chcete odhlásit ze svého účtu?', [
      { text: 'Zrušit', style: 'cancel' },
      { text: 'Odhlásit', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const initials = user?.displayName
    ? user.displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
    : 'CL';

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      {/* Vector mesh background */}
      <VectorMeshBackground />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Nastavení & Profil</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Konfigurace účtu a předvoleb aplikace
          </Text>
        </View>

        {/* User Profile Card */}
        <View
          style={[
            styles.profileCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.shadowOpacity,
            },
          ]}
        >
          <View style={styles.profileRow}>
            {/* Avatar with dynamic Neon Halo */}
            <View
              style={[
                styles.avatarHalo,
                {
                  backgroundColor: theme.deepViolet,
                  borderColor: theme.accent,
                  shadowColor: theme.accent,
                },
              ]}
            >
              <View style={[styles.avatarInner, { backgroundColor: theme.inputBg }]}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            </View>

            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: theme.textPrimary }]}>
                {user?.displayName || 'Lukáš Černík'}
              </Text>
              <Text style={[styles.profileEmail, { color: theme.textSecondary }]}>
                {user?.email || 'lukas.cernik@example.cz'}
              </Text>
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: user?.emailVerified
                      ? isDark ? 'rgba(6, 78, 59, 0.5)' : 'rgba(16, 185, 129, 0.12)'
                      : isDark ? 'rgba(120, 53, 15, 0.5)' : 'rgba(245, 158, 11, 0.12)',
                    borderColor: user?.emailVerified
                      ? isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.3)'
                      : isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.3)',
                  },
                ]}
              >
                <Ionicons
                  name={user?.emailVerified ? 'checkmark-circle' : 'time'}
                  size={13}
                  color={user?.emailVerified ? theme.success : theme.warning}
                />
                <Text
                  style={[
                    styles.verifiedText,
                    { color: user?.emailVerified ? theme.success : theme.warning },
                  ]}
                >
                  {user?.emailVerified ? 'E-mail ověřen' : 'Čeká na ověření'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Work Context Switcher (RBAC) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>PRACOVNÍ KONTEXT (RBAC)</Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.shadowOpacity,
            },
          ]}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>Režim servisní dílny</Text>
              <Text style={[styles.settingSub, { color: theme.textSecondary }]}>
                Zpřístupní zápis servisních úkonů a správu klientských vozů
              </Text>
            </View>
            <Switch
              value={isMechanicMode}
              onValueChange={handleToggleMechanic}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          {isMechanicMode && (
            <View style={[styles.workshopInputBox, { borderTopColor: theme.border }]}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Název provozovny / servisu:</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                value={workshopName}
                onChangeText={setWorkshopName}
                placeholder="Např. Autoservis Novák"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          )}
        </View>

        {/* OBD-II & Telemetry Source (FR8) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>OBD-II TELEMETRIE</Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.shadowOpacity,
            },
          ]}
        >
          <View style={styles.settingTextGroup}>
            <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>Zdroj telemetrie</Text>
            <Text style={[styles.settingSub, { color: theme.textSecondary }]}>
              {source === 'mock'
                ? 'Simulační režim (Mock OBD) pro testování a obhajobu bez vozidla'
                : savedAdapter
                ? `BLE adaptér • Poslední: ${savedAdapter.name}`
                : 'Bluetooth Low Energy 4.0 (Vgate iCar Pro / ELM327)'}
            </Text>
          </View>

          <View style={styles.telemetryModeRow}>
            <TouchableOpacity
              style={[
                styles.telemetryModeBtn,
                {
                  backgroundColor:
                    source === 'ble'
                      ? isDark
                        ? theme.accentSoft
                        : theme.badgeBg
                      : theme.inputBg,
                  borderColor: source === 'ble' ? theme.accent : theme.border,
                },
              ]}
              onPress={() => handleSelectTelemetrySource('ble')}
              activeOpacity={0.75}
            >
              <Ionicons
                name="bluetooth"
                size={16}
                color={source === 'ble' ? theme.accent : theme.textSecondary}
              />
              <Text
                style={[
                  styles.telemetryModeBtnText,
                  { color: source === 'ble' ? theme.accent : theme.textPrimary },
                ]}
              >
                BLE Adaptér
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.telemetryModeBtn,
                {
                  backgroundColor:
                    source === 'mock'
                      ? isDark
                        ? theme.accentSoft
                        : theme.badgeBg
                      : theme.inputBg,
                  borderColor: source === 'mock' ? theme.accent : theme.border,
                },
              ]}
              onPress={() => handleSelectTelemetrySource('mock')}
              activeOpacity={0.75}
            >
              <Ionicons
                name="hardware-chip-outline"
                size={16}
                color={source === 'mock' ? theme.accent : theme.textSecondary}
              />
              <Text
                style={[
                  styles.telemetryModeBtnText,
                  { color: source === 'mock' ? theme.accent : theme.textPrimary },
                ]}
              >
                Simulační režim
              </Text>
            </TouchableOpacity>
          </View>

          {source === 'ble' && !status.bleAvailable && (
            <Text style={[styles.bleHintText, { color: theme.warning }]}>
              Nativní BLE vyžaduje Development Build / APK (v Expo Go použijte Simulační režim).
            </Text>
          )}
        </View>

        {/* System & Accessibility */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>VZHLED & SYSTÉM</Text>
        </View>

        <View
          style={[
            styles.cardDivided,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.shadowOpacity,
            },
          ]}
        >
          {/* Row 1: Režim zobrazení (světlý / tmavý / systém) */}
          <TouchableOpacity
            style={styles.settingRowDivided}
            onPress={() => setIsThemeExpanded((prev) => !prev)}
            activeOpacity={0.7}
          >
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>Režim zobrazení</Text>
              <Text style={[styles.settingSub, { color: theme.textSecondary }]}>
                {getThemeSubtitle()}
              </Text>
            </View>
            <View style={styles.themeRightGroup}>
              <View style={[styles.themeIconBadge, { backgroundColor: theme.badgeBg, borderColor: theme.badgeBorder }]}>
                <Ionicons
                  name={
                    themePreference === 'system'
                      ? 'phone-portrait-outline'
                      : isDark
                      ? 'moon'
                      : 'sunny'
                  }
                  size={18}
                  color={theme.accent}
                />
              </View>
              <Ionicons
                name={isThemeExpanded ? 'chevron-up' : 'chevron-down'}
                size={19}
                color={theme.textSecondary}
              />
            </View>
          </TouchableOpacity>

          {isThemeExpanded && (
            <View style={[styles.themePickerContainer, { borderTopColor: theme.border }]}>
              {THEME_OPTIONS.map((option) => {
                const isSelected = themePreference === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.themeOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? theme.accentSoft
                            : theme.badgeBg
                          : theme.inputBg,
                        borderColor: isSelected ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setThemePreference(option.value)}
                    activeOpacity={0.75}
                  >
                    <View
                      style={[
                        styles.themeOptionIconWrap,
                        {
                          backgroundColor: isSelected
                            ? theme.accent
                            : isDark
                            ? `rgba(${theme.deepRgb}, 0.5)`
                            : 'rgba(100, 116, 139, 0.12)',
                        },
                      ]}
                    >
                      <Ionicons
                        name={option.icon}
                        size={17}
                        color={isSelected ? '#FFFFFF' : theme.textSecondary}
                      />
                    </View>
                    <View style={styles.themeOptionTextGroup}>
                      <Text
                        style={[
                          styles.themeOptionTitle,
                          { color: isSelected ? theme.accent : theme.textPrimary },
                        ]}
                      >
                        {option.label}
                      </Text>
                      <Text style={[styles.themeOptionDesc, { color: theme.textSecondary }]}>
                        {option.description}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isSelected ? theme.accent : theme.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Row 2: Barevné schéma (Akcent + dynamické logo) */}
          <TouchableOpacity
            style={styles.settingRowDivided}
            onPress={() => setIsAccentExpanded((prev) => !prev)}
            activeOpacity={0.7}
          >
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>Barevné schéma</Text>
              <Text style={[styles.settingSub, { color: theme.textSecondary }]}>
                {activePaletteMeta.name} • přebarví rozhraní i logo
              </Text>
            </View>
            <View style={styles.themeRightGroup}>
              <View
                style={[
                  styles.accentMiniBadge,
                  {
                    backgroundColor: activePaletteMeta.previewSecondary,
                    borderColor: activePaletteMeta.previewPrimary,
                  },
                ]}
              >
                <View
                  style={[
                    styles.accentMiniDot,
                    { backgroundColor: activePaletteMeta.previewPrimary },
                  ]}
                />
              </View>
              <Ionicons
                name={isAccentExpanded ? 'chevron-up' : 'chevron-down'}
                size={19}
                color={theme.textSecondary}
              />
            </View>
          </TouchableOpacity>

          {isAccentExpanded && (
            <View style={[styles.themePickerContainer, { borderTopColor: theme.border }]}>
              {ACCENT_PALETTES.map((palette) => {
                const isSelected = accentPalette === palette.id;
                return (
                  <TouchableOpacity
                    key={palette.id}
                    style={[
                      styles.themeOptionRow,
                      {
                        backgroundColor: isSelected
                          ? isDark
                            ? theme.accentSoft
                            : theme.badgeBg
                          : theme.inputBg,
                        borderColor: isSelected ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setAccentPalette(palette.id as AccentPaletteId)}
                    activeOpacity={0.75}
                  >
                    <View
                      style={[
                        styles.paletteLogoPreview,
                        {
                          borderColor: palette.previewPrimary,
                          backgroundColor: '#1A1A1A',
                        },
                      ]}
                    >
                      <BrandLogo
                        size={30}
                        accentColor={palette.previewPrimary}
                        fillColor={palette.previewSecondary}
                        backgroundColor="transparent"
                      />
                    </View>
                    <View style={styles.themeOptionTextGroup}>
                      <View style={styles.paletteNameRow}>
                        <Text
                          style={[
                            styles.themeOptionTitle,
                            { color: isSelected ? theme.accent : theme.textPrimary },
                          ]}
                        >
                          {palette.name}
                        </Text>
                      </View>
                      <Text style={[styles.themeOptionDesc, { color: theme.textSecondary }]}>
                        {palette.description}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={21}
                      color={isSelected ? theme.accent : theme.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Row 2: Podmínky používání & Soukromí */}
          <TouchableOpacity
            style={styles.settingRowDivided}
            onPress={() => navigation.navigate('TermsOfService')}
            activeOpacity={0.7}
          >
            <View style={styles.settingTextGroup}>
              <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>Podmínky používání & Soukromí</Text>
              <Text style={[styles.settingSub, { color: theme.textSecondary }]}>
                Zásady ochrany osobních údajů dle směrnice
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Sign Out Action Button */}
        <TouchableOpacity
          style={[
            styles.signOutBtn,
            {
              backgroundColor: isDark ? `rgba(${theme.deepRgb}, 0.3)` : 'rgba(239, 68, 68, 0.08)',
              borderColor: isDark ? 'rgba(239, 68, 68, 0.45)' : 'rgba(239, 68, 68, 0.25)',
            },
          ]}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={19} color="#F87171" style={styles.btnIcon} />
          <Text style={styles.signOutText}>Odhlásit se z aplikace</Text>
        </TouchableOpacity>

        {/* About App Box */}
        <View
          style={[
            styles.aboutBox,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.shadowOpacity,
            },
          ]}
        >
          <View
            style={[
              styles.aboutLogoWrap,
              { borderColor: theme.accent, backgroundColor: '#1A1A1A' },
            ]}
          >
            <BrandLogo size={40} backgroundColor="transparent" />
          </View>
          <View style={styles.aboutRow}>
            <Text style={[styles.appName, { color: theme.textPrimary }]}>CarLogix v0.1.0</Text>
          </View>
          <Text style={[styles.aboutText, { color: theme.textSecondary }]}>
            Maturitní projekt • Obor Informační technologie
          </Text>
          <Text style={[styles.aboutTextMuted, { color: theme.textSecondary }]}>
            Autor: <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>Lukáš Černík</Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    position: 'relative',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  profileCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 4,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarHalo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 2,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 5,
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  profileEmail: {
    fontSize: 12.5,
    marginTop: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 7,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionHeader: {
    marginBottom: 8,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#9CA3AF',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2D253D',
    backgroundColor: '#212124',
    padding: 16,
    marginBottom: 16,
  },
  cardDivided: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2D253D',
    backgroundColor: '#212124',
    paddingVertical: 4,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  settingRowDivided: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  themeRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accentMiniBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accentMiniDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  paletteLogoPreview: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  paletteNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themePickerContainer: {
    borderTopWidth: 1,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 8,
  },
  themeOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  themeOptionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  themeOptionTextGroup: {
    flex: 1,
  },
  themeOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  themeOptionDesc: {
    fontSize: 11.5,
    marginTop: 1,
    lineHeight: 15,
  },
  settingTextGroup: {
    flex: 1,
    paddingRight: 10,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  settingSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#2D2A36',
  },
  telemetryModeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  telemetryModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  telemetryModeBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bleHintText: {
    fontSize: 11.5,
    marginTop: 9,
    lineHeight: 16,
  },
  workshopInputBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2D2A36',
  },
  inputLabel: {
    fontSize: 12,
    marginBottom: 6,
    fontWeight: '600',
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#2D253D',
    backgroundColor: '#121118',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  btnIcon: {
    marginRight: 8,
  },
  signOutText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#F87171',
    letterSpacing: 0.2,
  },
  aboutBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    marginTop: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
  },
  aboutLogoWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  lightningIcon: {
    fontSize: 14,
  },
  appName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  aboutText: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },
  aboutTextMuted: {
    fontSize: 11.5,
    marginTop: 2,
    textAlign: 'center',
  },
});

