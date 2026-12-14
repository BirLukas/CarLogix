import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';
import { useAppColorScheme } from '../context/ThemeContext';
import { useOBD } from '../context/OBDContext';
import { MockDrivingScenario, OBDConnectionState } from '../services/obd';
import { VectorMeshBackground } from '../components';

const SCENARIO_OPTIONS: Array<{ value: MockDrivingScenario; label: string }> = [
  { value: 'auto', label: 'Auto cyklus' },
  { value: 'idle', label: 'Volnoběh' },
  { value: 'city', label: 'Město' },
  { value: 'highway', label: 'Dálnice' },
];

function getStatusMeta(state: OBDConnectionState): { label: string; color: string } {
  switch (state) {
    case 'connected':
      return { label: 'Připojeno', color: '#10B981' };
    case 'scanning':
      return { label: 'Skenuji BLE...', color: '#38BDF8' };
    case 'connecting':
      return { label: 'Připojuji GATT...', color: '#F59E0B' };
    case 'initializing':
      return { label: 'Inicializace ELM327...', color: '#F59E0B' };
    case 'waiting_ignition':
      return { label: 'Čekám na zapalování', color: '#F59E0B' };
    case 'reconnecting':
      return { label: 'Obnovuji spojení...', color: '#F59E0B' };
    case 'error':
      return { label: 'Chyba spojení', color: '#EF4444' };
    default:
      return { label: 'Odpojeno', color: '#9CA3AF' };
  }
}

export const TelemetryScreen: React.FC = () => {
  const colorScheme = useAppColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? Colors.dark : Colors.light;

  const {
    source,
    status,
    metrics,
    isPolling,
    isScanning,
    discoveredDevices,
    savedAdapter,
    initSteps,
    logs,
    mockScenario,
    mockIgnitionOn,
    dtcCodes,
    isDtcLoading,
    setSource,
    startScan,
    stopScan,
    connectMock,
    connectBle,
    disconnect,
    togglePolling,
    setMockScenario,
    setMockIgnition,
    resetMockColdStart,
    injectMockDtc,
    readDtcs,
    clearDtcs,
    clearLogs,
  } = useOBD();

  const [isHudMode, setIsHudMode] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [isConnectingAction, setIsConnectingAction] = useState(false);

  // Auto-connect Mock simulator on first visit when Mock source is selected and disconnected
  useEffect(() => {
    if (source === 'mock' && status.state === 'disconnected') {
      connectMock().catch(() => undefined);
    }
    // Only on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusMeta = getStatusMeta(status.state);
  const isBusy =
    isConnectingAction || status.state === 'connecting' || status.state === 'initializing';

  const handleStartScan = async () => {
    if (isScanning) {
      stopScan();
      return;
    }
    const res = await startScan();
    if (!res.ok && res.error) {
      Alert.alert('Bluetooth BLE', res.error);
    }
  };

  const handleConnectBle = async (deviceId: string, deviceName: string) => {
    setIsConnectingAction(true);
    const res = await connectBle(deviceId, deviceName);
    setIsConnectingAction(false);
    if (!res.ok && res.error) {
      Alert.alert('Připojení k adaptéru selhalo', res.error);
    }
  };

  const handleConnectMock = async () => {
    setIsConnectingAction(true);
    const res = await connectMock();
    setIsConnectingAction(false);
    if (!res.ok && res.error) {
      Alert.alert('Simulátor OBD-II', res.error);
    }
  };

  const handleReadDtcs = async () => {
    try {
      const codes = await readDtcs();
      if (codes.length === 0) {
        Alert.alert('Diagnostika ECU (Mode 03)', 'V paměti řídicí jednotky nebyly nalezeny žádné závady.');
      }
    } catch (err) {
      Alert.alert('Chyba diagnostiky', err instanceof Error ? err.message : String(err));
    }
  };

  const handleClearDtcs = () => {
    Alert.alert(
      'Vymazat paměť závad (Mode 04)',
      'Opravdu chcete vymazat uložené chybové kódy a zhasnout kontrolku motoru (MIL)?',
      [
        { text: 'Zrušit', style: 'cancel' },
        {
          text: 'Vymazat',
          style: 'destructive',
          onPress: async () => {
            try {
              const ok = await clearDtcs();
              Alert.alert(
                ok ? 'Paměť závad vymazána' : 'Mazání selhalo',
                ok
                  ? 'Příkaz 04 (Mode 04) byl úspěšně potvrzen řídicí jednotkou.'
                  : 'Řídicí jednotka nepotvrdila vymazání chyb.'
              );
            } catch (err) {
              Alert.alert('Chyba', err instanceof Error ? err.message : String(err));
            }
          },
        },
      ]
    );
  };

  const handleInjectMockDtc = () => {
    injectMockDtc('P0300');
    Alert.alert(
      'Simulovaná chyba vložena',
      'Do simulované ECU byl zapsán kód P0300 (vynechávání zapalování). Klikněte na „Vyčíst chyby“ pro jeho zobrazení.'
    );
  };

  const coolantColor =
    metrics.coolantTemp > 95
      ? theme.danger
      : metrics.coolantTemp > 0 && metrics.coolantTemp < 60
      ? '#38BDF8'
      : isHudMode
      ? '#FFFFFF'
      : theme.textPrimary;

  const consumptionDisplay =
    metrics.speed > 2
      ? `${(metrics.currentConsumptionLPer100Km ?? 0).toFixed(1)} l/100`
      : `${(metrics.idleConsumptionLPerHour ?? 0).toFixed(2)} l/h`;

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safeArea,
        { backgroundColor: isHudMode ? '#000000' : theme.background },
      ]}
    >
      {!isHudMode && <VectorMeshBackground />}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.brandTag}>CARLOGIX • TELEMETRIE</Text>
            <Text style={[styles.title, { color: isHudMode ? '#FFFFFF' : theme.textPrimary }]}>
              OBD-II Cluster
            </Text>
            <View style={styles.statusPillRow}>
              <View style={[styles.statusDot, { backgroundColor: statusMeta.color }]} />
              <Text style={[styles.subtitle, { color: isHudMode ? '#9CA3AF' : theme.textSecondary }]}>
                {statusMeta.label} • {source === 'mock' ? 'Mock OBD' : status.adapterName || 'BLE 4.0'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.hudButton,
              {
                backgroundColor: isHudMode ? theme.neonPink : theme.card,
                borderColor: isHudMode ? theme.neonPink : theme.cardBorder,
              },
              isHudMode && styles.hudButtonActiveGlow,
            ]}
            onPress={() => setIsHudMode(!isHudMode)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="contrast"
              size={16}
              color={isHudMode ? '#FFFFFF' : theme.neonPink}
            />
            <Text
              style={[
                styles.hudButtonText,
                { color: isHudMode ? '#FFFFFF' : theme.textPrimary },
              ]}
            >
              HUD
            </Text>
          </TouchableOpacity>
        </View>

        {/* HUD Banner */}
        {isHudMode && (
          <View
            style={[
              styles.hudBanner,
              { backgroundColor: isDark ? '#2A0C6240' : 'rgba(255, 1, 143, 0.12)' },
            ]}
          >
            <Ionicons name="sparkles" size={14} color="#FF018F" />
            <Text style={styles.hudBannerText}>
              REŽIM ZRCADLENÍ (HUD) – Položte telefon na palubní desku pod čelní sklo
            </Text>
          </View>
        )}

        {/* Waiting for ignition / reconnecting banner */}
        {!isHudMode && (status.state === 'waiting_ignition' || status.state === 'reconnecting') && (
          <View
            style={[
              styles.alertBanner,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.1)',
                borderColor: 'rgba(245, 158, 11, 0.45)',
              },
            ]}
          >
            <Ionicons name="warning-outline" size={18} color={theme.warning} />
            <Text style={[styles.alertBannerText, { color: theme.warning }]}>
              {status.state === 'waiting_ignition'
                ? 'ECU neodpovídá (zapalování vypnuto). Aplikace plynule čeká na obnovení sběrnice.'
                : 'Adaptér byl odpojen. Probíhá automatický pokus o opětovné připojení...'}
            </Text>
          </View>
        )}

        {/* Live Gauges Grid (with optional HUD mirroring) */}
        <View style={[styles.gaugesContainer, isHudMode && styles.hudMirror]}>
          <View style={styles.dualGaugeRow}>
            <View
              style={[
                styles.gaugeCard,
                {
                  backgroundColor: isHudMode ? '#0B0A12' : theme.card,
                  borderColor: isHudMode ? theme.neonPink : theme.cardBorder,
                  shadowColor: isHudMode ? '#FF018F' : theme.shadowColor,
                  shadowOpacity: isHudMode ? 0.35 : theme.shadowOpacity,
                },
                styles.gaugeCardGlow,
              ]}
            >
              <View style={styles.gaugeHeaderRow}>
                <Ionicons name="speedometer-outline" size={14} color={theme.neonPink} />
                <Text style={[styles.gaugeLabel, { color: theme.neonPink }]}>RYCHLOST</Text>
              </View>
              <Text
                style={[styles.gaugeBigValue, { color: isHudMode ? '#FFFFFF' : theme.textPrimary }]}
              >
                {metrics.speed}
              </Text>
              <Text style={[styles.gaugeUnit, { color: theme.textSecondary }]}>KM / H</Text>
            </View>

            <View
              style={[
                styles.gaugeCard,
                {
                  backgroundColor: isHudMode ? '#0B0A12' : theme.card,
                  borderColor: isHudMode ? theme.neonPink : theme.cardBorder,
                  shadowColor: isHudMode ? '#FF018F' : theme.shadowColor,
                  shadowOpacity: isHudMode ? 0.35 : theme.shadowOpacity,
                },
                styles.gaugeCardGlow,
              ]}
            >
              <View style={styles.gaugeHeaderRow}>
                <Ionicons name="flash-outline" size={14} color={theme.neonPink} />
                <Text style={[styles.gaugeLabel, { color: theme.neonPink }]}>OTÁČKY</Text>
              </View>
              <Text
                style={[styles.gaugeBigValue, { color: isHudMode ? '#FFFFFF' : theme.textPrimary }]}
              >
                {metrics.rpm}
              </Text>
              <Text style={[styles.gaugeUnit, { color: theme.textSecondary }]}>RPM</Text>
            </View>
          </View>

          <View style={styles.tripleGaugeRow}>
            <View
              style={[
                styles.miniGaugeCard,
                {
                  backgroundColor: isHudMode ? '#0B0A12' : theme.card,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <Ionicons name="thermometer-outline" size={16} color={theme.neonPink} />
              <Text style={[styles.miniGaugeLabel, { color: theme.textSecondary }]}>Chladivo</Text>
              <Text style={[styles.miniGaugeVal, { color: coolantColor }]}>
                {metrics.coolantTemp} °C
              </Text>
            </View>

            <View
              style={[
                styles.miniGaugeCard,
                {
                  backgroundColor: isHudMode ? '#0B0A12' : theme.card,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <Ionicons name="water-outline" size={16} color={theme.neonPink} />
              <Text style={[styles.miniGaugeLabel, { color: theme.textSecondary }]}>Spotřeba</Text>
              <Text
                style={[styles.miniGaugeVal, { color: isHudMode ? '#FFFFFF' : theme.textPrimary }]}
              >
                {consumptionDisplay}
              </Text>
            </View>

            <View
              style={[
                styles.miniGaugeCard,
                {
                  backgroundColor: isHudMode ? '#0B0A12' : theme.card,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <Ionicons name="pulse-outline" size={16} color={theme.neonPink} />
              <Text style={[styles.miniGaugeLabel, { color: theme.textSecondary }]}>MAP / MAF</Text>
              <Text
                style={[styles.miniGaugeVal, { color: isHudMode ? '#FFFFFF' : theme.textPrimary }]}
              >
                {metrics.mapPressure ?? 0} kPa
              </Text>
              <Text style={[styles.miniGaugeSub, { color: theme.textSecondary }]}>
                {(metrics.mafAirFlow ?? 0).toFixed(1)} g/s
              </Text>
            </View>
          </View>
        </View>

        {/* Controls below are hidden in HUD projection mode */}
        {!isHudMode && (
          <>
            {/* Source Switcher & Connection Card */}
            <View
              style={[
                styles.panelCard,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}
            >
              <View style={styles.panelHeaderRow}>
                <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
                  Zdroj telemetrie & Připojení
                </Text>
                {status.batteryVoltage !== undefined && status.isConnected && (
                  <View style={[styles.voltageBadge, { borderColor: theme.badgeBorder, backgroundColor: theme.badgeBg }]}>
                    <Ionicons name="battery-charging-outline" size={13} color={theme.neonPink} />
                    <Text style={[styles.voltageText, { color: theme.textPrimary }]}>
                      {status.batteryVoltage.toFixed(1)} V
                    </Text>
                  </View>
                )}
              </View>

              {/* Segmented Source Switch */}
              <View style={styles.segmentRow}>
                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        source === 'ble'
                          ? isDark
                            ? 'rgba(255, 1, 143, 0.16)'
                            : 'rgba(255, 1, 143, 0.1)'
                          : theme.inputBg,
                      borderColor: source === 'ble' ? theme.neonPink : theme.border,
                    },
                  ]}
                  onPress={() => setSource('ble')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="bluetooth"
                    size={15}
                    color={source === 'ble' ? theme.neonPink : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: source === 'ble' ? theme.neonPink : theme.textPrimary },
                    ]}
                  >
                    BLE Adaptér
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        source === 'mock'
                          ? isDark
                            ? 'rgba(255, 1, 143, 0.16)'
                            : 'rgba(255, 1, 143, 0.1)'
                          : theme.inputBg,
                      borderColor: source === 'mock' ? theme.neonPink : theme.border,
                    },
                  ]}
                  onPress={() => setSource('mock')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="hardware-chip-outline"
                    size={15}
                    color={source === 'mock' ? theme.neonPink : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: source === 'mock' ? theme.neonPink : theme.textPrimary },
                    ]}
                  >
                    Simulátor (Mock)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Active Adapter Technical Metadata */}
              {status.isConnected && (
                <View style={[styles.metaBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
                  <Text style={[styles.metaLine, { color: theme.textPrimary }]}>
                    Adaptér: <Text style={styles.metaBold}>{status.adapterVersion || status.adapterName}</Text>
                  </Text>
                  <Text style={[styles.metaLine, { color: theme.textSecondary }]}>
                    Protokol ECU: {status.protocol || 'AUTO'}
                  </Text>
                  {status.gattProfile && (
                    <Text style={[styles.metaLine, { color: theme.textSecondary }]}>
                      GATT profil: {status.gattProfile.profileLabel} ({status.gattProfile.discoveredServicesCount} služeb)
                    </Text>
                  )}
                </View>
              )}

              {/* BLE Mode Controls */}
              {source === 'ble' ? (
                <View style={{ marginTop: 12, gap: 10 }}>
                  {!status.bleAvailable && (
                    <View
                      style={[
                        styles.infoBox,
                        {
                          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)',
                          borderColor: 'rgba(245, 158, 11, 0.35)',
                        },
                      ]}
                    >
                      <Text style={[styles.infoBoxText, { color: theme.warning }]}>
                        Nativní BLE modul (react-native-ble-plx) vyžaduje Development Build nebo APK. V Expo Go přepněte na Simulační režim.
                      </Text>
                    </View>
                  )}

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: theme.neonPink }]}
                      onPress={handleStartScan}
                      disabled={isBusy}
                      activeOpacity={0.8}
                    >
                      {isScanning ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Ionicons name="search" size={16} color="#FFFFFF" />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {isScanning ? 'Zastavit sken' : 'Skenovat BLE'}
                      </Text>
                    </TouchableOpacity>

                    {status.isConnected ? (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { borderColor: theme.danger }]}
                        onPress={disconnect}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.secondaryBtnText, { color: theme.danger }]}>Odpojit</Text>
                      </TouchableOpacity>
                    ) : savedAdapter ? (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { borderColor: theme.border, backgroundColor: theme.inputBg }]}
                        onPress={() => handleConnectBle(savedAdapter.id, savedAdapter.name)}
                        disabled={isBusy}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]} numberOfLines={1}>
                          Poslední: {savedAdapter.name}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {status.errorMessage && status.state === 'error' && (
                    <Text style={[styles.errorText, { color: theme.danger }]}>{status.errorMessage}</Text>
                  )}

                  {/* Discovered BLE Devices List */}
                  {discoveredDevices.length > 0 && (
                    <View style={{ gap: 8, marginTop: 4 }}>
                      <Text style={[styles.subLabel, { color: theme.textSecondary }]}>
                        Nalezená BLE zařízení ({discoveredDevices.length}):
                      </Text>
                      {discoveredDevices.map((dev) => (
                        <TouchableOpacity
                          key={dev.id}
                          style={[
                            styles.deviceRow,
                            {
                              backgroundColor: theme.inputBg,
                              borderColor: dev.isLikelyOBD ? theme.neonPink : theme.border,
                            },
                          ]}
                          onPress={() => handleConnectBle(dev.id, dev.name)}
                          disabled={isBusy}
                          activeOpacity={0.75}
                        >
                          <View style={{ flex: 1 }}>
                            <View style={styles.deviceNameRow}>
                              <Text style={[styles.deviceName, { color: theme.textPrimary }]}>
                                {dev.name}
                              </Text>
                              {dev.isLikelyOBD && (
                                <View style={styles.obdTag}>
                                  <Text style={styles.obdTagText}>OBD-II</Text>
                                </View>
                              )}
                            </View>
                            <Text style={[styles.deviceSub, { color: theme.textSecondary }]}>
                              ID: {dev.id.slice(0, 17)} {dev.rssi !== null ? `• ${dev.rssi} dBm` : ''}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={theme.neonPink} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                /* Mock Simulator Controls */
                <View style={{ marginTop: 12, gap: 12 }}>
                  <View style={styles.actionRow}>
                    {!status.isConnected ? (
                      <TouchableOpacity
                        style={[styles.primaryBtn, { backgroundColor: theme.neonPink }]}
                        onPress={handleConnectMock}
                        disabled={isBusy}
                        activeOpacity={0.8}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Ionicons name="play" size={16} color="#FFFFFF" />
                        )}
                        <Text style={styles.primaryBtnText}>Spustit simulátor</Text>
                      </TouchableOpacity>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={[
                            styles.primaryBtn,
                            { backgroundColor: isPolling ? (isDark ? theme.deepViolet : '#2A0C62') : theme.neonPink },
                          ]}
                          onPress={togglePolling}
                          activeOpacity={0.8}
                        >
                          <Ionicons name={isPolling ? 'pause' : 'play'} size={15} color="#FFFFFF" />
                          <Text style={styles.primaryBtnText}>
                            {isPolling ? 'Pozastavit čtení' : 'Obnovit čtení'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.secondaryBtn, { borderColor: theme.border, backgroundColor: theme.inputBg }]}
                          onPress={disconnect}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>Odpojit</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>

                  {/* Driving Scenario Chips */}
                  <View>
                    <Text style={[styles.subLabel, { color: theme.textSecondary, marginBottom: 6 }]}>
                      Jízdní scénář (Peugeot 206 1.4i KFW):
                    </Text>
                    <View style={styles.chipsRow}>
                      {SCENARIO_OPTIONS.map((opt) => {
                        const active = mockScenario === opt.value;
                        return (
                          <TouchableOpacity
                            key={opt.value}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? theme.neonPink : theme.inputBg,
                                borderColor: active ? theme.neonPink : theme.border,
                              },
                            ]}
                            onPress={() => setMockScenario(opt.value)}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                { color: active ? '#FFFFFF' : theme.textPrimary },
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Demo Triggers: Cold start, Ignition fault, Inject DTC */}
                  <View style={styles.chipsRow}>
                    <TouchableOpacity
                      style={[styles.demoActionChip, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
                      onPress={resetMockColdStart}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="snow-outline" size={14} color="#38BDF8" />
                      <Text style={[styles.demoActionText, { color: theme.textPrimary }]}>Studený start</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.demoActionChip,
                        {
                          backgroundColor: mockIgnitionOn ? theme.inputBg : 'rgba(245, 158, 11, 0.16)',
                          borderColor: mockIgnitionOn ? theme.border : theme.warning,
                        },
                      ]}
                      onPress={() => setMockIgnition(!mockIgnitionOn)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="key-outline"
                        size={14}
                        color={mockIgnitionOn ? theme.success : theme.warning}
                      />
                      <Text style={[styles.demoActionText, { color: theme.textPrimary }]}>
                        Zapalování: {mockIgnitionOn ? 'ZAP' : 'VYP'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.demoActionChip, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
                      onPress={handleInjectMockDtc}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="bug-outline" size={14} color={theme.danger} />
                      <Text style={[styles.demoActionText, { color: theme.textPrimary }]}>+ Chyba P0300</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>

            {/* DTC Diagnostics Card (Mode 03 / Mode 04) */}
            <View
              style={[
                styles.panelCard,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}
            >
              <View style={styles.panelHeaderRow}>
                <View>
                  <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
                    Diagnostika motoru (DTC)
                  </Text>
                  <Text style={[styles.panelSubtitle, { color: theme.textSecondary }]}>
                    Čtení (Mode 03) a mazání (Mode 04) chybových kódů ECU
                  </Text>
                </View>
              </View>

              <View style={[styles.actionRow, { marginTop: 10 }]}>
                <TouchableOpacity
                  style={[
                    styles.secondaryBtn,
                    {
                      flex: 1,
                      backgroundColor: theme.inputBg,
                      borderColor: theme.neonPink,
                    },
                  ]}
                  onPress={handleReadDtcs}
                  disabled={!status.isConnected || isDtcLoading}
                  activeOpacity={0.8}
                >
                  {isDtcLoading ? (
                    <ActivityIndicator size="small" color={theme.neonPink} />
                  ) : (
                    <Text style={[styles.secondaryBtnText, { color: theme.neonPink }]}>
                      Vyčíst chyby (03)
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.secondaryBtn,
                    {
                      flex: 1,
                      backgroundColor: theme.inputBg,
                      borderColor: dtcCodes.length > 0 ? theme.danger : theme.border,
                    },
                  ]}
                  onPress={handleClearDtcs}
                  disabled={!status.isConnected || isDtcLoading}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.secondaryBtnText,
                      { color: dtcCodes.length > 0 ? theme.danger : theme.textSecondary },
                    ]}
                  >
                    Smazat chyby (04)
                  </Text>
                </TouchableOpacity>
              </View>

              {dtcCodes.length > 0 ? (
                <View style={{ gap: 8, marginTop: 12 }}>
                  {dtcCodes.map((dtc) => (
                    <View
                      key={dtc.code}
                      style={[
                        styles.dtcCard,
                        {
                          backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.06)',
                          borderColor: 'rgba(239, 68, 68, 0.4)',
                        },
                      ]}
                    >
                      <View style={styles.dtcHeader}>
                        <Text style={[styles.dtcCode, { color: theme.danger }]}>{dtc.code}</Text>
                        <Text style={[styles.dtcSeverity, { color: theme.danger }]}>
                          {dtc.severity === 'critical' ? 'KRITICKÁ' : 'VAROVÁNÍ'}
                        </Text>
                      </View>
                      <Text style={[styles.dtcDesc, { color: theme.textPrimary }]}>
                        {dtc.description}
                      </Text>
                      <Text style={[styles.dtcAction, { color: theme.textSecondary }]}>
                        Doporučení: {dtc.recommendedAction}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.dtcEmptyText, { color: theme.textSecondary }]}>
                  {status.isConnected
                    ? 'Žádné aktivní chybové kódy v zobrazení. Použijte „Vyčíst chyby“.'
                    : 'Pro diagnostiku nejprve připojte adaptér nebo spusťte simulátor.'}
                </Text>
              )}
            </View>

            {/* Collapsible ELM327 AT Init & Live Hex Console */}
            <View
              style={[
                styles.panelCard,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}
            >
              <TouchableOpacity
                style={styles.panelHeaderRow}
                onPress={() => setIsConsoleOpen((prev) => !prev)}
                activeOpacity={0.75}
              >
                <View>
                  <Text style={[styles.panelTitle, { color: theme.textPrimary }]}>
                    ELM327 Konzole & AT Inicializace
                  </Text>
                  <Text style={[styles.panelSubtitle, { color: theme.textSecondary }]}>
                    Hexadecimální komunikace a sekvence ATZ → ATSP0
                  </Text>
                </View>
                <Ionicons
                  name={isConsoleOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>

              {isConsoleOpen && (
                <View style={{ marginTop: 12, gap: 10 }}>
                  {initSteps.length > 0 && (
                    <View style={[styles.consoleBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
                      <Text style={[styles.consoleTitle, { color: theme.neonPink }]}>
                        INICIALIZAČNÍ SEKVENCE ELM327
                      </Text>
                      {initSteps.map((step) => (
                        <View key={step.command} style={styles.initStepRow}>
                          <Ionicons
                            name={step.ok ? 'checkmark-circle' : 'close-circle'}
                            size={14}
                            color={step.ok ? theme.success : theme.danger}
                          />
                          <Text style={[styles.monoText, { color: theme.textPrimary, fontWeight: '700' }]}>
                            {step.command}
                          </Text>
                          <Text
                            style={[styles.monoText, { color: theme.textSecondary, flex: 1 }]}
                            numberOfLines={1}
                          >
                            → {step.response}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={[styles.consoleBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
                    <View style={styles.panelHeaderRow}>
                      <Text style={[styles.consoleTitle, { color: theme.neonPink }]}>
                        ŽIVÝ LOG SBĚRNICE ({logs.length})
                      </Text>
                      {logs.length > 0 && (
                        <TouchableOpacity onPress={clearLogs}>
                          <Text style={[styles.clearLogText, { color: theme.textSecondary }]}>
                            Vyčistit
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    {logs.length === 0 ? (
                      <Text style={[styles.monoText, { color: theme.textSecondary }]}>
                        Zatím žádná komunikace.
                      </Text>
                    ) : (
                      logs.slice(0, 14).map((entry) => (
                        <Text
                          key={entry.id}
                          style={[
                            styles.monoText,
                            {
                              color:
                                entry.direction === 'error'
                                  ? theme.danger
                                  : entry.direction === 'tx'
                                  ? theme.neonPink
                                  : entry.direction === 'info'
                                  ? '#38BDF8'
                                  : theme.textPrimary,
                            },
                          ]}
                        >
                          [{entry.timestamp}] {entry.direction === 'tx' ? 'TX >' : entry.direction === 'rx' ? 'RX <' : '••'}{' '}
                          {entry.message}
                        </Text>
                      ))
                    )}
                  </View>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandTag: {
    color: '#FF018F',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  hudButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  hudButtonActiveGlow: {
    shadowColor: '#FF018F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 6,
  },
  hudButtonText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hudBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderColor: '#FF018F',
    borderWidth: 1,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  hudBannerText: {
    color: '#FF018F',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    flex: 1,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  alertBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  gaugesContainer: {
    gap: 12,
    marginBottom: 16,
  },
  hudMirror: {
    transform: [{ scaleX: -1 }],
  },
  dualGaugeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gaugeCard: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 150,
  },
  gaugeCardGlow: {
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  gaugeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  gaugeLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  gaugeBigValue: {
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
  },
  gaugeUnit: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginTop: 4,
  },
  tripleGaugeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  miniGaugeCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 3,
  },
  miniGaugeLabel: {
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '600',
  },
  miniGaugeVal: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  miniGaugeSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  panelCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  panelHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  panelSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  voltageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  voltageText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  metaLine: {
    fontSize: 11.5,
  },
  metaBold: {
    fontWeight: '800',
  },
  infoBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  infoBoxText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  subLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  deviceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deviceName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  obdTag: {
    backgroundColor: '#FF018F',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  obdTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  deviceSub: {
    fontSize: 11,
    marginTop: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  demoActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  demoActionText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  dtcCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  dtcHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dtcCode: {
    fontSize: 15,
    fontWeight: '900',
  },
  dtcSeverity: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  dtcDesc: {
    fontSize: 13,
    fontWeight: '700',
  },
  dtcAction: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  dtcEmptyText: {
    fontSize: 12,
    marginTop: 10,
    lineHeight: 17,
  },
  consoleBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 5,
  },
  consoleTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  initStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monoText: {
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 16,
  },
  clearLogText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
