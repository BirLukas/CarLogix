import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OBDLiveMetrics } from '../types';
import {
  BLEDeviceInfo,
  ELM327InitStep,
  MockDrivingScenario,
  OBDConnectionStatus,
  OBDDiagnosticCode,
  OBDLogEntry,
  OBDService,
  TelemetrySource,
} from '../services/obd';

const STORAGE_KEY_SOURCE = '@carlogix_obd_source';
const STORAGE_KEY_LAST_ADAPTER = '@carlogix_obd_last_adapter';
const MAX_LOG_ENTRIES = 45;

export interface SavedBleAdapter {
  id: string;
  name: string;
}

interface OBDContextValue {
  source: TelemetrySource;
  status: OBDConnectionStatus;
  metrics: OBDLiveMetrics;
  isPolling: boolean;
  isScanning: boolean;
  discoveredDevices: BLEDeviceInfo[];
  savedAdapter: SavedBleAdapter | null;
  initSteps: ELM327InitStep[];
  logs: OBDLogEntry[];
  mockScenario: MockDrivingScenario;
  mockIgnitionOn: boolean;
  dtcCodes: OBDDiagnosticCode[];
  isDtcLoading: boolean;
  setSource: (source: TelemetrySource) => Promise<void>;
  startScan: () => Promise<{ ok: boolean; error?: string }>;
  stopScan: () => void;
  connectMock: () => Promise<{ ok: boolean; error?: string }>;
  connectBle: (deviceId: string, deviceName: string) => Promise<{ ok: boolean; error?: string }>;
  disconnect: () => Promise<void>;
  togglePolling: () => void;
  setMockScenario: (scenario: MockDrivingScenario) => void;
  setMockIgnition: (on: boolean) => void;
  resetMockColdStart: () => void;
  injectMockDtc: (code?: string) => void;
  readDtcs: () => Promise<OBDDiagnosticCode[]>;
  clearDtcs: () => Promise<boolean>;
  clearLogs: () => void;
}

const INITIAL_METRICS: OBDLiveMetrics = {
  rpm: 0,
  speed: 0,
  coolantTemp: 0,
  mapPressure: 0,
  mafAirFlow: 0,
  intakeAirTemp: 24,
  currentConsumptionLPer100Km: 0,
  idleConsumptionLPerHour: 0,
};

const OBDContext = createContext<OBDContextValue | undefined>(undefined);

export const OBDProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [source, setSourceState] = useState<TelemetrySource>('mock');
  const [status, setStatus] = useState<OBDConnectionStatus>(() => OBDService.getStatus());
  const [metrics, setMetrics] = useState<OBDLiveMetrics>(INITIAL_METRICS);
  const [isPolling, setIsPolling] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [discoveredDevices, setDiscoveredDevices] = useState<BLEDeviceInfo[]>([]);
  const [savedAdapter, setSavedAdapter] = useState<SavedBleAdapter | null>(null);
  const [initSteps, setInitSteps] = useState<ELM327InitStep[]>([]);
  const [logs, setLogs] = useState<OBDLogEntry[]>([]);
  const [mockScenario, setMockScenarioState] = useState<MockDrivingScenario>('auto');
  const [mockIgnitionOn, setMockIgnitionOnState] = useState(true);
  const [dtcCodes, setDtcCodes] = useState<OBDDiagnosticCode[]>([]);
  const [isDtcLoading, setIsDtcLoading] = useState(false);

  const stopScanRef = useRef<(() => void) | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const isPollingRef = useRef(isPolling);
  isPollingRef.current = isPolling;

  const syncStatus = useCallback(() => {
    if (!isMountedRef.current) return;
    setStatus(OBDService.getStatus());
  }, []);

  // Wire ELM327 log stream
  useEffect(() => {
    isMountedRef.current = true;
    OBDService.setLogListener((entry) => {
      if (!isMountedRef.current) return;
      setLogs((prev) => {
        const next = [entry, ...prev];
        return next.length > MAX_LOG_ENTRIES ? next.slice(0, MAX_LOG_ENTRIES) : next;
      });
    });

    // Load persisted telemetry source & last paired adapter
    (async () => {
      try {
        const [storedSource, storedAdapter] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_SOURCE),
          AsyncStorage.getItem(STORAGE_KEY_LAST_ADAPTER),
        ]);
        if (!isMountedRef.current) return;

        if (storedSource === 'ble' || storedSource === 'mock') {
          setSourceState(storedSource);
          OBDService.setSource(storedSource);
          syncStatus();
        }
        if (storedAdapter) {
          const parsed = JSON.parse(storedAdapter) as SavedBleAdapter;
          if (parsed?.id && parsed?.name) {
            setSavedAdapter(parsed);
          }
        }
      } catch {
        // Ignore AsyncStorage read errors
      }
    })();

    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      stopScanRef.current?.();
      OBDService.setLogListener(undefined);
    };
  }, [syncStatus]);

  const stopPollingLoop = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const scheduleNextPoll = useCallback(() => {
    stopPollingLoop();
    if (!isMountedRef.current || !isPollingRef.current) return;

    const currentStatus = OBDService.getStatus();
    if (!currentStatus.isConnected) return;

    pollTimerRef.current = setTimeout(async () => {
      if (!isMountedRef.current || !isPollingRef.current) return;
      try {
        const { metrics: nextMetrics } = await OBDService.pollOnce();
        if (!isMountedRef.current) return;
        setMetrics(nextMetrics);
        syncStatus();
      } catch {
        // Graceful tolerance: if transport dropped, status listener handles transition
        if (!isMountedRef.current) return;
        syncStatus();
      }

      if (isMountedRef.current && isPollingRef.current && OBDService.getStatus().isConnected) {
        scheduleNextPoll();
      }
    }, currentStatus.isSimulated ? 600 : 450);
  }, [stopPollingLoop, syncStatus]);

  // Start or stop polling loop when connection state or polling toggle changes
  useEffect(() => {
    if (status.isConnected && isPolling) {
      scheduleNextPoll();
    } else {
      stopPollingLoop();
    }
    return () => {
      stopPollingLoop();
    };
  }, [status.isConnected, isPolling, scheduleNextPoll, stopPollingLoop]);

  const stopScan = useCallback(() => {
    if (stopScanRef.current) {
      stopScanRef.current();
      stopScanRef.current = null;
    }
    setIsScanning(false);
    syncStatus();
  }, [syncStatus]);

  const startScan = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    stopScan();
    setDiscoveredDevices([]);
    setIsScanning(true);

    try {
      const stop = await OBDService.scanDevices((device) => {
        if (!isMountedRef.current) return;
        setDiscoveredDevices((prev) => {
          const existingIdx = prev.findIndex((d) => d.id === device.id);
          let next: BLEDeviceInfo[];
          if (existingIdx >= 0) {
            next = [...prev];
            next[existingIdx] = device;
          } else {
            next = [...prev, device];
          }
          // Sort OBD adapters first, then by RSSI signal strength
          return next.sort((a, b) => {
            if (a.isLikelyOBD !== b.isLikelyOBD) return a.isLikelyOBD ? -1 : 1;
            return (b.rssi ?? -120) - (a.rssi ?? -120);
          });
        });
      }, 10000);

      stopScanRef.current = stop;
      syncStatus();

      // Auto-clear scanning indicator after scan timeout
      setTimeout(() => {
        if (isMountedRef.current) {
          setIsScanning(false);
          syncStatus();
        }
      }, 10200);

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isMountedRef.current) {
        setIsScanning(false);
        syncStatus();
      }
      return { ok: false, error: msg };
    }
  }, [stopScan, syncStatus]);

  const disconnect = useCallback(async () => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    stopPollingLoop();
    stopScan();
    await OBDService.disconnect();
    if (!isMountedRef.current) return;
    setMetrics(INITIAL_METRICS);
    syncStatus();
  }, [stopPollingLoop, stopScan, syncStatus]);

  const setSource = useCallback(
    async (nextSource: TelemetrySource) => {
      await disconnect();
      setSourceState(nextSource);
      OBDService.setSource(nextSource);
      setInitSteps([]);
      setDtcCodes([]);
      syncStatus();
      try {
        await AsyncStorage.setItem(STORAGE_KEY_SOURCE, nextSource);
      } catch {
        // Ignore storage error
      }
    },
    [disconnect, syncStatus]
  );

  const connectMock = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    stopScan();
    setSourceState('mock');
    OBDService.setSource('mock');
    setInitSteps([]);
    syncStatus();

    const result = await OBDService.connect({ source: 'mock' });
    if (!isMountedRef.current) return { ok: false };

    setInitSteps(result.steps);
    syncStatus();

    if (result.success) {
      setIsPolling(true);
      try {
        const first = await OBDService.pollOnce();
        if (isMountedRef.current) {
          setMetrics(first.metrics);
          syncStatus();
        }
      } catch {
        // Handled by next poll
      }
      return { ok: true };
    }

    return { ok: false, error: result.errorMessage };
  }, [stopScan, syncStatus]);

  const connectBle = useCallback(
    async (deviceId: string, deviceName: string): Promise<{ ok: boolean; error?: string }> => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      stopScan();
      setSourceState('ble');
      OBDService.setSource('ble');
      setInitSteps([]);
      syncStatus();

      const adapterInfo: SavedBleAdapter = { id: deviceId, name: deviceName };
      setSavedAdapter(adapterInfo);
      AsyncStorage.setItem(STORAGE_KEY_LAST_ADAPTER, JSON.stringify(adapterInfo)).catch(() => undefined);
      AsyncStorage.setItem(STORAGE_KEY_SOURCE, 'ble').catch(() => undefined);

      const result = await OBDService.connect({
        source: 'ble',
        deviceId,
        deviceName,
        onUnexpectedDisconnect: () => {
          if (!isMountedRef.current) return;
          stopPollingLoop();
          syncStatus();
          // Graceful automatic reconnect attempt after 4 seconds (PRD Section 7)
          reconnectTimerRef.current = setTimeout(() => {
            if (!isMountedRef.current) return;
            const st = OBDService.getStatus();
            if (st.state === 'reconnecting' && st.source === 'ble') {
              OBDService.connect({
                source: 'ble',
                deviceId,
                deviceName,
              })
                .then((retryRes) => {
                  if (!isMountedRef.current) return;
                  if (retryRes.steps.length > 0) setInitSteps(retryRes.steps);
                  syncStatus();
                })
                .catch(() => {
                  if (isMountedRef.current) syncStatus();
                });
            }
          }, 4000);
        },
      });

      if (!isMountedRef.current) return { ok: false };

      setInitSteps(result.steps);
      syncStatus();

      if (result.success) {
        setIsPolling(true);
        try {
          const first = await OBDService.pollOnce();
          if (isMountedRef.current) {
            setMetrics(first.metrics);
            syncStatus();
          }
        } catch {
          // Handled by next poll
        }
        return { ok: true };
      }

      return { ok: false, error: result.errorMessage };
    },
    [stopPollingLoop, stopScan, syncStatus]
  );

  const togglePolling = useCallback(() => {
    setIsPolling((prev) => !prev);
  }, []);

  const setMockScenario = useCallback((scenario: MockDrivingScenario) => {
    setMockScenarioState(scenario);
    OBDService.setMockScenario(scenario);
  }, []);

  const setMockIgnition = useCallback((on: boolean) => {
    setMockIgnitionOnState(on);
    OBDService.setMockIgnition(on);
  }, []);

  const resetMockColdStart = useCallback(() => {
    OBDService.resetMockColdStart();
  }, []);

  const injectMockDtc = useCallback((code: string = 'P0300') => {
    OBDService.injectMockDtc(code);
  }, []);

  const readDtcs = useCallback(async (): Promise<OBDDiagnosticCode[]> => {
    setIsDtcLoading(true);
    try {
      const codes = await OBDService.readDtcs();
      if (isMountedRef.current) {
        setDtcCodes(codes);
      }
      return codes;
    } finally {
      if (isMountedRef.current) {
        setIsDtcLoading(false);
      }
    }
  }, []);

  const clearDtcs = useCallback(async (): Promise<boolean> => {
    setIsDtcLoading(true);
    try {
      const ok = await OBDService.clearDtcs();
      if (ok && isMountedRef.current) {
        setDtcCodes([]);
      }
      return ok;
    } finally {
      if (isMountedRef.current) {
        setIsDtcLoading(false);
      }
    }
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return (
    <OBDContext.Provider
      value={{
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
      }}
    >
      {children}
    </OBDContext.Provider>
  );
};

export const useOBD = (): OBDContextValue => {
  const ctx = useContext(OBDContext);
  if (!ctx) {
    throw new Error('useOBD must be used inside OBDProvider');
  }
  return ctx;
};
