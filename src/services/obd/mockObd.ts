import { encodeMode01Response, OBD_PIDS } from './elm327';
import { MockDrivingScenario, OBDTransport } from './types';

export interface MockEngineState {
  rpm: number;
  speed: number;
  coolantTemp: number;
  mapPressure: number;
  intakeAirTemp: number;
  throttlePosition: number;
  gear: number;
  ignitionOn: boolean;
  scenario: MockDrivingScenario;
  activeDtcs: string[];
}

/**
 * Software Mock OBD-II / ELM327 Transport (PRD FR8).
 * Responds with genuine ELM327 AT responses and hexadecimal OBD-II frames
 * so the real ELM327 parser is exercised during testing and defense demos.
 */
export class MockOBDTransport implements OBDTransport {
  public readonly name = 'Mock Simulator (Peugeot 206 1.4i KFW)';
  public readonly isSimulated = true;

  private connected = false;
  private scenario: MockDrivingScenario = 'auto';
  private ignitionOn = true;
  private startTimeMs = Date.now();
  private lastTickMs = Date.now();

  // Simulated vehicle physics state
  private speed = 0;
  private targetSpeed = 50;
  private rpm = 850;
  private coolantTemp = 26; // Starts cold so warmup progression is visible
  private mapPressure = 32;
  private intakeAirTemp = 24;
  private throttlePosition = 12;
  private gear = 0;

  // Simulated DTC storage (Mode 03 / Mode 04)
  private activeDtcs: string[] = [];

  private disconnectListeners = new Set<(reason?: string) => void>();

  public async connect(): Promise<void> {
    this.connected = true;
    this.startTimeMs = Date.now();
    this.lastTickMs = Date.now();
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public async disconnect(): Promise<void> {
    const wasConnected = this.connected;
    this.connected = false;
    if (wasConnected) {
      this.disconnectListeners.forEach((cb) => cb('Odpojeno uživatelem'));
    }
  }

  public onDisconnect(listener: (reason?: string) => void): () => void {
    this.disconnectListeners.add(listener);
    return () => {
      this.disconnectListeners.delete(listener);
    };
  }

  public setScenario(scenario: MockDrivingScenario): void {
    this.scenario = scenario;
  }

  public getScenario(): MockDrivingScenario {
    return this.scenario;
  }

  public setIgnitionOn(on: boolean): void {
    this.ignitionOn = on;
  }

  public isIgnitionOn(): boolean {
    return this.ignitionOn;
  }

  public resetColdStart(): void {
    this.coolantTemp = 24;
    this.speed = 0;
    this.rpm = 950;
    this.startTimeMs = Date.now();
  }

  public setWarmEngine(): void {
    this.coolantTemp = 89;
  }

  public injectDtc(code: string = 'P0300'): void {
    const normalized = code.trim().toUpperCase();
    if (!this.activeDtcs.includes(normalized)) {
      this.activeDtcs.push(normalized);
    }
  }

  public getActiveDtcCodes(): string[] {
    return [...this.activeDtcs];
  }

  public getEngineState(): MockEngineState {
    this.stepSimulation();
    return {
      rpm: Math.round(this.rpm),
      speed: Math.round(this.speed),
      coolantTemp: Math.round(this.coolantTemp),
      mapPressure: Math.round(this.mapPressure),
      intakeAirTemp: Math.round(this.intakeAirTemp),
      throttlePosition: Math.round(this.throttlePosition),
      gear: this.gear,
      ignitionOn: this.ignitionOn,
      scenario: this.scenario,
      activeDtcs: [...this.activeDtcs],
    };
  }

  /**
   * Advances simulated engine warmup, speed, gear selection, RPM and MAP pressure.
   */
  private stepSimulation(): void {
    const now = Date.now();
    const dtSec = Math.min(2.5, Math.max(0.05, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    if (!this.ignitionOn) {
      this.speed = Math.max(0, this.speed - 25 * dtSec);
      this.rpm = 0;
      this.mapPressure = 100; // Atmospheric pressure when engine is off
      this.throttlePosition = 0;
      this.gear = 0;
      return;
    }

    const elapsedSec = (now - this.startTimeMs) / 1000;

    // Pick target speed based on scenario
    if (this.scenario === 'idle') {
      this.targetSpeed = 0;
    } else if (this.scenario === 'city') {
      const cycle = elapsedSec % 36;
      if (cycle < 5) this.targetSpeed = 0;
      else if (cycle < 18) this.targetSpeed = 48;
      else if (cycle < 28) this.targetSpeed = 35;
      else this.targetSpeed = 52;
    } else if (this.scenario === 'highway') {
      this.targetSpeed = 120 + Math.sin(elapsedSec / 6) * 8;
    } else {
      // 'auto': smooth demo cycle (idle -> city -> country road -> highway -> deceleration)
      const cycle = elapsedSec % 60;
      if (cycle < 6) this.targetSpeed = 0;
      else if (cycle < 20) this.targetSpeed = 52;
      else if (cycle < 36) this.targetSpeed = 88;
      else if (cycle < 50) this.targetSpeed = 118;
      else this.targetSpeed = 20;
    }

    // Smooth acceleration / deceleration
    const diff = this.targetSpeed - this.speed;
    const maxAccel = diff > 0 ? 11 : 18; // km/h per second
    const deltaSpeed = Math.max(-maxAccel * dtSec, Math.min(maxAccel * dtSec, diff));
    this.speed = Math.max(0, Math.min(175, this.speed + deltaSpeed));

    // Gear & RPM model tuned for Peugeot 206 1.4i (5-speed MA5 gearbox)
    const speedRatioByGear = [0, 7.8, 14.5, 21.5, 28.5, 34.5]; // km/h per 1000 RPM
    if (this.speed < 2) {
      this.gear = 0;
      const coldIdleBonus = this.coolantTemp < 50 ? 180 : 0;
      const idleJitter = (Math.random() - 0.5) * 45;
      this.rpm = 820 + coldIdleBonus + idleJitter;
    } else {
      if (this.speed < 22) this.gear = 1;
      else if (this.speed < 44) this.gear = 2;
      else if (this.speed < 68) this.gear = 3;
      else if (this.speed < 94) this.gear = 4;
      else this.gear = 5;

      const baseRpm = (this.speed / speedRatioByGear[this.gear]) * 1000;
      const rpmJitter = (Math.random() - 0.5) * 60;
      this.rpm = Math.max(950, Math.min(6200, baseRpm + rpmJitter));
    }

    // Gradual coolant warmup from cold start to ~90 °C thermostat equilibrium
    if (this.coolantTemp < 89) {
      const loadFactor = 0.6 + (this.rpm / 3000) * 0.9;
      this.coolantTemp = Math.min(90, this.coolantTemp + 1.15 * loadFactor * dtSec);
    } else {
      this.coolantTemp = 89.5 + Math.sin(elapsedSec / 8) * 1.5;
    }

    // MAP pressure (kPa): ~30-34 at idle, higher under acceleration/load
    const accelLoad = Math.max(0, diff) * 1.1;
    const speedLoad = (this.speed / 130) * 28;
    const mapJitter = (Math.random() - 0.5) * 3;
    this.mapPressure = Math.max(26, Math.min(98, 30 + accelLoad + speedLoad + mapJitter));

    // Intake air temp & throttle position
    this.intakeAirTemp = 24 + Math.min(14, (this.coolantTemp - 24) * 0.18);
    this.throttlePosition = Math.max(8, Math.min(92, 10 + accelLoad * 1.4 + speedLoad * 0.9));
  }

  /**
   * Encodes active DTCs into a genuine Mode 03 hex response (e.g. "43 03 00 04 20").
   */
  private encodeDtcMode03(): string {
    if (this.activeDtcs.length === 0) {
      return '43 00 00';
    }
    const prefixBits: Record<string, number> = { P: 0, C: 1, B: 2, U: 3 };
    const hexPairs: string[] = [];

    for (const dtc of this.activeDtcs) {
      if (dtc.length !== 5) continue;
      const p = prefixBits[dtc[0]] ?? 0;
      const d1 = parseInt(dtc[1], 16) || 0;
      const d2 = parseInt(dtc[2], 16) || 0;
      const firstByte = (p << 6) | ((d1 & 0x3) << 4) | (d2 & 0xf);
      const secondByte = parseInt(dtc.slice(3, 5), 16) || 0;
      hexPairs.push(
        firstByte.toString(16).toUpperCase().padStart(2, '0'),
        secondByte.toString(16).toUpperCase().padStart(2, '0')
      );
    }

    return `43 ${hexPairs.join(' ')}`;
  }

  public async sendCommand(command: string): Promise<string> {
    if (!this.connected) {
      throw new Error('Mock OBD adaptér není připojen.');
    }

    const cmd = command.trim().toUpperCase().replace(/\s+/g, '');

    // Small realistic latency (12-35 ms)
    await new Promise((resolve) => setTimeout(resolve, 18));

    // AT commands always work even when ignition is off (adapter powered by pin 16 +12V)
    if (cmd === 'ATZ') return 'ELM327 v2.3 (CarLogix Mock)\r>';
    if (cmd === 'ATE0' || cmd === 'ATL0' || cmd === 'ATS0' || cmd === 'ATH0' || cmd === 'ATSP0') {
      return 'OK\r>';
    }
    if (cmd === 'ATI') return 'ELM327 v2.3 (CarLogix Mock)\r>';
    if (cmd === 'ATDP') return 'AUTO, ISO 14230-4 (KWP FAST)\r>';
    if (cmd === 'ATRV') return this.ignitionOn ? '14.1V\r>' : '12.3V\r>';

    // When ignition is off, ECU cannot respond to OBD-II PIDs
    if (!this.ignitionOn) {
      return 'UNABLE TO CONNECT\r>';
    }

    this.stepSimulation();

    switch (cmd) {
      case OBD_PIDS.RPM: {
        const encoded = Math.round(this.rpm * 4);
        const a = (encoded >> 8) & 0xff;
        const b = encoded & 0xff;
        return `${encodeMode01Response('0C', [a, b])}\r>`;
      }
      case OBD_PIDS.SPEED: {
        return `${encodeMode01Response('0D', [Math.round(this.speed)])}\r>`;
      }
      case OBD_PIDS.COOLANT_TEMP: {
        return `${encodeMode01Response('05', [Math.round(this.coolantTemp) + 40])}\r>`;
      }
      case OBD_PIDS.MAP_PRESSURE: {
        return `${encodeMode01Response('0B', [Math.round(this.mapPressure)])}\r>`;
      }
      case OBD_PIDS.INTAKE_AIR_TEMP: {
        return `${encodeMode01Response('0F', [Math.round(this.intakeAirTemp) + 40])}\r>`;
      }
      case OBD_PIDS.MAF_AIRFLOW: {
        // Peugeot 206 1.4i KFW does not have a MAF sensor (returns NO DATA),
        // triggering our Speed-Density MAP->MAF calculation automatically!
        return 'NO DATA\r>';
      }
      case OBD_PIDS.ENGINE_LOAD: {
        const loadByte = Math.round((this.mapPressure / 100) * 255);
        return `${encodeMode01Response('04', [loadByte])}\r>`;
      }
      case OBD_PIDS.THROTTLE_POS: {
        const thrByte = Math.round((this.throttlePosition / 100) * 255);
        return `${encodeMode01Response('11', [thrByte])}\r>`;
      }
      case OBD_PIDS.READ_DTC: {
        return `${this.encodeDtcMode03()}\r>`;
      }
      case OBD_PIDS.CLEAR_DTC: {
        this.activeDtcs = [];
        return '44\r>';
      }
      default:
        return 'NO DATA\r>';
    }
  }
}
