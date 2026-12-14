import { OBDLiveMetrics } from '../../types';
import {
  BleOBDTransport,
  getBleUnavailableReason,
  isNativeBleAvailable,
  scanBleDevices,
} from './bleObd';
import { ELM327Controller } from './elm327';
import { MockOBDTransport } from './mockObd';
import {
  BLEDeviceInfo,
  ELM327InitResult,
  MockDrivingScenario,
  OBDConnectionState,
  OBDConnectionStatus,
  OBDDiagnosticCode,
  OBDLogEntry,
  OBDLogListener,
  OBDTransport,
  TelemetrySource,
} from './types';

export * from './types';
export * from './elm327';
export * from './bleObd';
export * from './mockObd';

/**
 * Unified OBD-II facade coordinating BLE GATT transport, ELM327 protocol controller,
 * and software Mock OBD simulator.
 */
export class OBDService {
  private static source: TelemetrySource = 'mock';
  private static state: OBDConnectionState = 'disconnected';
  private static activeTransport: OBDTransport | null = null;
  private static controller: ELM327Controller | null = null;
  private static mockTransport: MockOBDTransport = new MockOBDTransport();

  private static adapterName: string | undefined = undefined;
  private static adapterId: string | undefined = undefined;
  private static adapterVersion: string | undefined = undefined;
  private static protocol: string | undefined = undefined;
  private static batteryVoltage: number | undefined = undefined;
  private static errorMessage: string | undefined = undefined;
  private static lastMetrics: OBDLiveMetrics = {
    rpm: 0,
    speed: 0,
    coolantTemp: 0,
    mapPressure: 0,
    mafAirFlow: 0,
    intakeAirTemp: 24,
    currentConsumptionLPer100Km: 0,
    idleConsumptionLPerHour: 0,
  };

  private static logListener?: OBDLogListener;

  public static setLogListener(listener?: OBDLogListener): void {
    this.logListener = listener;
    this.controller?.setLogListener(listener);
  }

  public static getStatus(): OBDConnectionStatus {
    const gattProfile =
      this.activeTransport instanceof BleOBDTransport
        ? this.activeTransport.getGattProfile() ?? undefined
        : undefined;

    return {
      isConnected: this.state === 'connected' || this.state === 'waiting_ignition',
      state: this.state,
      adapterName:
        this.adapterName ??
        (this.source === 'mock' ? 'Mock Simulator (OBD-II)' : 'Vgate iCar Pro BLE'),
      adapterId: this.adapterId,
      isSimulated: this.source === 'mock',
      source: this.source,
      protocol: this.protocol,
      adapterVersion: this.adapterVersion,
      batteryVoltage: this.batteryVoltage,
      gattProfile,
      errorMessage: this.errorMessage,
      bleAvailable: isNativeBleAvailable(),
    };
  }

  public static setSimulationMode(enabled: boolean): void {
    this.source = enabled ? 'mock' : 'ble';
  }

  public static setSource(source: TelemetrySource): void {
    this.source = source;
  }

  public static getSource(): TelemetrySource {
    return this.source;
  }

  public static getMockTransport(): MockOBDTransport {
    return this.mockTransport;
  }

  public static getMockMetrics(): OBDLiveMetrics {
    return this.getSimulatedMetrics();
  }

  /**
   * Synchronous snapshot of simulated metrics (for quick previews/backwards compatibility).
   */
  public static getSimulatedMetrics(): OBDLiveMetrics {
    const s = this.mockTransport.getEngineState();
    return {
      rpm: s.rpm,
      speed: s.speed,
      coolantTemp: s.coolantTemp,
      mapPressure: s.mapPressure,
      intakeAirTemp: s.intakeAirTemp,
      throttlePosition: s.throttlePosition,
      mafAirFlow: this.lastMetrics.mafAirFlow ?? 0,
      currentConsumptionLPer100Km: this.lastMetrics.currentConsumptionLPer100Km ?? 0,
      idleConsumptionLPerHour: this.lastMetrics.idleConsumptionLPerHour ?? 0,
      batteryVoltage: s.ignitionOn ? 14.1 : 12.3,
      timestamp: Date.now(),
    };
  }

  public static async scanDevices(
    onDeviceFound: (device: BLEDeviceInfo) => void,
    durationMs: number = 10000
  ): Promise<() => void> {
    if (!isNativeBleAvailable()) {
      throw new Error(getBleUnavailableReason());
    }
    this.state = 'scanning';
    this.errorMessage = undefined;
    try {
      return await scanBleDevices(onDeviceFound, durationMs);
    } catch (err) {
      this.state = 'error';
      this.errorMessage = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  /**
   * Connects to either the Mock OBD simulator or a real BLE device,
   * discovers GATT services, and runs the ELM327 AT initialization sequence.
   */
  public static async connect(options?: {
    source?: TelemetrySource;
    deviceId?: string;
    deviceName?: string;
    onUnexpectedDisconnect?: (reason?: string) => void;
  }): Promise<ELM327InitResult> {
    const targetSource = options?.source ?? this.source;
    await this.disconnect();

    this.source = targetSource;
    this.errorMessage = undefined;
    this.state = 'connecting';

    try {
      let transport: OBDTransport;

      if (targetSource === 'mock') {
        await this.mockTransport.connect();
        transport = this.mockTransport;
        this.adapterName = this.mockTransport.name;
        this.adapterId = 'mock-peugeot-206-kfw';
      } else {
        if (!options?.deviceId) {
          throw new Error('Vyberte prosím BLE OBD-II adaptér ze seznamu.');
        }
        const bleTransport = new BleOBDTransport(
          options.deviceId,
          options.deviceName || 'Vgate iCar Pro BLE'
        );
        await bleTransport.connect();
        transport = bleTransport;
        this.adapterName = bleTransport.name;
        this.adapterId = bleTransport.deviceId;
      }

      this.activeTransport = transport;
      if (transport.onDisconnect) {
        transport.onDisconnect((reason) => {
          this.state = 'reconnecting';
          this.errorMessage = reason || 'Spojení s adaptérem bylo přerušeno.';
          options?.onUnexpectedDisconnect?.(reason);
        });
      }

      this.state = 'initializing';
      const controller = new ELM327Controller(transport, this.logListener);
      this.controller = controller;

      const initResult = await controller.initialize();
      if (!initResult.success) {
        this.state = 'error';
        this.errorMessage = initResult.errorMessage || 'Inicializace ELM327 selhala.';
        await transport.disconnect();
        this.activeTransport = null;
        this.controller = null;
        return initResult;
      }

      this.adapterVersion = initResult.adapterVersion;
      this.protocol = initResult.protocol;
      this.batteryVoltage = initResult.batteryVoltage;
      this.state = 'connected';
      this.errorMessage = undefined;

      return initResult;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.state = 'error';
      this.errorMessage = msg;
      this.activeTransport = null;
      this.controller = null;
      return {
        success: false,
        adapterVersion: 'ELM327',
        protocol: 'Neznámý',
        steps: [],
        errorMessage: msg,
      };
    }
  }

  public static async disconnect(): Promise<void> {
    if (this.activeTransport) {
      try {
        await this.activeTransport.disconnect();
      } catch {
        // Ignore disconnect cleanup error
      }
    }
    this.activeTransport = null;
    this.controller = null;
    this.state = 'disconnected';
    this.errorMessage = undefined;
  }

  /**
   * Executes one live PID polling cycle through the active ELM327Controller.
   */
  public static async pollOnce(): Promise<{
    metrics: OBDLiveMetrics;
    ignitionOff: boolean;
  }> {
    if (!this.controller || !this.activeTransport?.isConnected()) {
      throw new Error('OBD adaptér není připojen.');
    }

    const result = await this.controller.pollLiveMetrics({
      ...this.lastMetrics,
      batteryVoltage: this.batteryVoltage,
    });

    this.lastMetrics = result.metrics;
    if (result.ignitionOff) {
      this.state = 'waiting_ignition';
    } else if (this.state === 'waiting_ignition') {
      this.state = 'connected';
    }

    return result;
  }

  public static async readDtcs(): Promise<OBDDiagnosticCode[]> {
    if (!this.controller || !this.activeTransport?.isConnected()) {
      throw new Error('Pro čtení chybových kódů nejprve připojte OBD-II adaptér.');
    }
    return this.controller.readDtcCodes();
  }

  public static async clearDtcs(): Promise<boolean> {
    if (!this.controller || !this.activeTransport?.isConnected()) {
      throw new Error('Pro smazání chybových kódů nejprve připojte OBD-II adaptér.');
    }
    return this.controller.clearDtcCodes();
  }

  public static setMockScenario(scenario: MockDrivingScenario): void {
    this.mockTransport.setScenario(scenario);
  }

  public static setMockIgnition(on: boolean): void {
    this.mockTransport.setIgnitionOn(on);
  }

  public static resetMockColdStart(): void {
    this.mockTransport.resetColdStart();
  }

  public static injectMockDtc(code: string = 'P0300'): void {
    this.mockTransport.injectDtc(code);
  }
}

export type { OBDLogEntry };
