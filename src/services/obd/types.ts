import { OBDLiveMetrics } from '../../types';

export type TelemetrySource = 'ble' | 'mock';

export type OBDConnectionState =
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'initializing'
  | 'connected'
  | 'waiting_ignition'
  | 'reconnecting'
  | 'error';

export type MockDrivingScenario = 'auto' | 'idle' | 'city' | 'highway';

export interface BLEDeviceInfo {
  id: string;
  name: string;
  localName?: string | null;
  rssi: number | null;
  isLikelyOBD: boolean;
  serviceUUIDs?: string[];
}

export interface GATTProfileInfo {
  serviceUUID: string;
  writeCharacteristicUUID: string;
  notifyCharacteristicUUID: string;
  writeWithResponse: boolean;
  discoveredServicesCount: number;
  profileLabel: string;
}

export interface ELM327InitStep {
  command: string;
  description: string;
  response: string;
  ok: boolean;
}

export interface ELM327InitResult {
  success: boolean;
  adapterVersion: string;
  protocol: string;
  batteryVoltage?: number;
  steps: ELM327InitStep[];
  errorMessage?: string;
}

export interface OBDDiagnosticCode {
  code: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  recommendedAction: string;
}

export interface OBDLogEntry {
  id: string;
  timestamp: string;
  direction: 'tx' | 'rx' | 'info' | 'error';
  message: string;
}

export interface OBDConnectionStatus {
  isConnected: boolean;
  state: OBDConnectionState;
  adapterName?: string;
  adapterId?: string;
  isSimulated: boolean;
  source: TelemetrySource;
  protocol?: string;
  adapterVersion?: string;
  batteryVoltage?: number;
  gattProfile?: GATTProfileInfo;
  errorMessage?: string;
  bleAvailable: boolean;
}

/**
 * Low-level transport abstraction implemented by both the real BLE GATT driver
 * and the software Mock OBD-II simulator.
 */
export interface OBDTransport {
  readonly name: string;
  readonly isSimulated: boolean;
  isConnected(): boolean;
  sendCommand(command: string, timeoutMs?: number): Promise<string>;
  disconnect(): Promise<void>;
  onDisconnect?(listener: (reason?: string) => void): () => void;
}

export type TelemetryMetricsListener = (metrics: OBDLiveMetrics) => void;
export type OBDLogListener = (entry: OBDLogEntry) => void;
