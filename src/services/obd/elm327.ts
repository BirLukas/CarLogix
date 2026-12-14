import { OBDLiveMetrics } from '../../types';
import {
  ELM327InitResult,
  ELM327InitStep,
  OBDDiagnosticCode,
  OBDLogEntry,
  OBDLogListener,
  OBDTransport,
} from './types';

/**
 * Standard OBD-II Mode 01 PIDs & Mode 03/04 diagnostic commands.
 */
export const OBD_PIDS = {
  ENGINE_LOAD: '0104',
  COOLANT_TEMP: '0105',
  MAP_PRESSURE: '010B',
  RPM: '010C',
  SPEED: '010D',
  INTAKE_AIR_TEMP: '010F',
  MAF_AIRFLOW: '0110',
  THROTTLE_POS: '0111',
  READ_DTC: '03',
  CLEAR_DTC: '04',
} as const;

/**
 * Standard ELM327 AT initialization commands per PRD FR6.
 */
export const ELM327_INIT_COMMANDS: Array<{
  command: string;
  description: string;
  timeoutMs: number;
  required: boolean;
}> = [
  { command: 'ATZ', description: 'Reset adaptéru ELM327', timeoutMs: 3500, required: true },
  { command: 'ATE0', description: 'Vypnutí echa příkazů', timeoutMs: 1800, required: true },
  { command: 'ATL0', description: 'Vypnutí přechodů na nový řádek', timeoutMs: 1800, required: true },
  { command: 'ATS0', description: 'Kompaktní formát hex zpráv', timeoutMs: 1800, required: false },
  { command: 'ATH0', description: 'Skrytí hlaviček sběrnice', timeoutMs: 1800, required: false },
  { command: 'ATSP0', description: 'Automatická detekce protokolu ECU', timeoutMs: 2500, required: true },
];

/**
 * Czech DTC dictionary focused on common EOBD / PSA (Peugeot 206 1.4i KFW) faults.
 */
export const DTC_DICTIONARY: Record<string, Omit<OBDDiagnosticCode, 'code'>> = {
  P0105: {
    description: 'Porucha obvodu snímače tlaku v sacím potrubí (MAP)',
    severity: 'warning',
    recommendedAction: 'Zkontrolujte podtlakovou hadičku, konektor a samotný MAP senzor na sacím potrubí.',
  },
  P0115: {
    description: 'Porucha obvodu snímače teploty chladicí kapaliny (ECT)',
    severity: 'warning',
    recommendedAction: 'Ověřte konektor čidla teploty vody na termostatu a změřte jeho odpor.',
  },
  P0118: {
    description: 'Vysoký signál snímače teploty chladicí kapaliny motoru',
    severity: 'warning',
    recommendedAction: 'Zkontrolujte přerušený vodič nebo vadné zelené čidlo teploty chladiva.',
  },
  P0130: {
    description: 'Porucha obvodu lambda sondy (Řada 1, snímač 1)',
    severity: 'warning',
    recommendedAction: 'Zkontrolujte kabeláž přední lambda sondy a těsnost výfukového potrubí.',
  },
  P0135: {
    description: 'Porucha vyhřívání lambda sondy (Řada 1, snímač 1)',
    severity: 'warning',
    recommendedAction: 'Změřte odpor topného tělíska přední lambda sondy a zkontrolujte pojistku.',
  },
  P0171: {
    description: 'Příliš chudá palivová směs (Řada 1)',
    severity: 'warning',
    recommendedAction: 'Hledejte přisávání falešného vzduchu v sání, zkontrolujte tlak paliva a lambda sondu.',
  },
  P0172: {
    description: 'Příliš bohatá palivová směs (Řada 1)',
    severity: 'warning',
    recommendedAction: 'Zkontrolujte vstřikovače, regulátor tlaku paliva a čidlo teploty motoru.',
  },
  P0300: {
    description: 'Detekováno náhodné vynechávání zapalování ve více válcích',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte zapalovací cívku (lištu), zapalovací svíčky a stav vstřikovačů.',
  },
  P0301: {
    description: 'Vynechávání zapalování – 1. válec',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte svíčku, zapalovací modul a vstřikovač na 1. válci.',
  },
  P0302: {
    description: 'Vynechávání zapalování – 2. válec',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte svíčku, zapalovací modul a vstřikovač na 2. válci.',
  },
  P0303: {
    description: 'Vynechávání zapalování – 3. válec',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte svíčku, zapalovací modul a vstřikovač na 3. válci.',
  },
  P0304: {
    description: 'Vynechávání zapalování – 4. válec',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte svíčku, zapalovací modul a vstřikovač na 4. válci.',
  },
  P0335: {
    description: 'Porucha obvodu snímače polohy klikového hřídele',
    severity: 'critical',
    recommendedAction: 'Zkontrolujte čidlo otáček klikové hřídele (motýlek) a jeho konektor.',
  },
  P0420: {
    description: 'Účinnost katalyzátoru pod prahovou hodnotou (Řada 1)',
    severity: 'warning',
    recommendedAction: 'Ověřte funkci zadní lambda sondy, těsnost výfuku a stav katalyzátoru.',
  },
  P0500: {
    description: 'Porucha snímače rychlosti vozidla (VSS)',
    severity: 'warning',
    recommendedAction: 'Zkontrolujte snímač rychlosti na převodovce nebo čidla ABS.',
  },
};

export function lookupDtcInfo(code: string): OBDDiagnosticCode {
  const normalized = code.trim().toUpperCase();
  const known = DTC_DICTIONARY[normalized];
  if (known) {
    return { code: normalized, ...known };
  }

  const prefix = normalized[0];
  const systemLabel =
    prefix === 'P'
      ? 'pohonné jednotky (Powertrain)'
      : prefix === 'C'
      ? 'podvozku (Chassis)'
      : prefix === 'B'
      ? 'karoserie (Body)'
      : 'komunikační sítě (Network)';

  return {
    code: normalized,
    description: `Diagnostická závada ${systemLabel} (${normalized})`,
    severity: prefix === 'P' ? 'warning' : 'info',
    recommendedAction: 'Doporučujeme ověřit detailní příčinu kódu v servisní dokumentaci vozidla.',
  };
}

/**
 * Strips ELM327 prompts, control chars, and extra whitespace.
 */
export function cleanELMResponse(raw: string): string {
  return raw
    .replace(/\r/g, '\n')
    .replace(/>/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.toUpperCase().startsWith('SEARCHING'))
    .join('\n')
    .trim();
}

export interface ELMErrorStatus {
  isError: boolean;
  kind?: 'no_data' | 'unable_to_connect' | 'bus_error' | 'stopped' | 'unknown';
  message?: string;
}

/**
 * Detects standard ELM327 error / bus-fault responses.
 */
export function classifyELMError(raw: string): ELMErrorStatus {
  const upper = raw.toUpperCase();
  if (upper.includes('UNABLE TO CONNECT')) {
    return {
      isError: true,
      kind: 'unable_to_connect',
      message: 'Nelze navázat spojení s ECU (zkontrolujte zapnuté zapalování).',
    };
  }
  if (upper.includes('BUS INIT: ...ERROR') || upper.includes('BUS ERROR') || upper.includes('CAN ERROR') || upper.includes('DATA ERROR')) {
    return {
      isError: true,
      kind: 'bus_error',
      message: 'Chyba komunikace na sběrnici vozidla.',
    };
  }
  if (upper.includes('NO DATA')) {
    return {
      isError: true,
      kind: 'no_data',
      message: 'Řídicí jednotka nevrátila data pro tento PID.',
    };
  }
  if (upper.includes('STOPPED')) {
    return {
      isError: true,
      kind: 'stopped',
      message: 'Dotaz byl přerušen adaptérem.',
    };
  }
  if (upper.includes('?') || upper.includes('ERROR')) {
    return {
      isError: true,
      kind: 'unknown',
      message: `Adaptér vrátil chybu: ${cleanELMResponse(raw)}`,
    };
  }
  return { isError: false };
}

/**
 * Extracts data bytes (A, B, C, D...) for a Mode 01 PID response (header 41 <PID>).
 * Works with both spaced ("41 0C 1A F8") and compact ("410C1AF8") ELM327 output,
 * and tolerates echoed commands or multi-line responses.
 */
export function extractMode01Bytes(raw: string, pidCommand: string): number[] | null {
  if (!raw) return null;
  const err = classifyELMError(raw);
  if (err.isError) return null;

  const cleanPid = pidCommand.replace(/\s+/g, '').toUpperCase();
  const pidHex = cleanPid.length >= 4 ? cleanPid.slice(2, 4) : cleanPid;
  const expectedPrefix = `41${pidHex}`;

  const lines = cleanELMResponse(raw).split('\n');
  for (const line of lines) {
    const hexOnly = line.replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
    const idx = hexOnly.indexOf(expectedPrefix);
    if (idx === -1) continue;

    const payload = hexOnly.slice(idx + expectedPrefix.length);
    if (payload.length < 2) continue;

    const bytes: number[] = [];
    for (let i = 0; i + 1 < payload.length; i += 2) {
      const byteVal = parseInt(payload.slice(i, i + 2), 16);
      if (!Number.isNaN(byteVal)) {
        bytes.push(byteVal);
      }
    }
    if (bytes.length > 0) {
      return bytes;
    }
  }

  return null;
}

/**
 * PID 010C: Engine RPM = ((A * 256) + B) / 4
 */
export function parseRpm(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.RPM);
  if (!bytes || bytes.length < 2) return null;
  return Math.round((bytes[0] * 256 + bytes[1]) / 4);
}

/**
 * PID 010D: Vehicle Speed (km/h) = A
 */
export function parseSpeed(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.SPEED);
  if (!bytes || bytes.length < 1) return null;
  return bytes[0];
}

/**
 * PID 0105: Engine Coolant Temperature (°C) = A - 40
 */
export function parseCoolantTemp(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.COOLANT_TEMP);
  if (!bytes || bytes.length < 1) return null;
  return bytes[0] - 40;
}

/**
 * PID 010B: Intake Manifold Absolute Pressure (MAP, kPa) = A
 */
export function parseMapPressure(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.MAP_PRESSURE);
  if (!bytes || bytes.length < 1) return null;
  return bytes[0];
}

/**
 * PID 0110: Mass Air Flow (MAF, g/s) = ((A * 256) + B) / 100
 */
export function parseMafAirFlow(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.MAF_AIRFLOW);
  if (!bytes || bytes.length < 2) return null;
  return Number(((bytes[0] * 256 + bytes[1]) / 100).toFixed(2));
}

/**
 * PID 010F: Intake Air Temperature (°C) = A - 40
 */
export function parseIntakeAirTemp(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.INTAKE_AIR_TEMP);
  if (!bytes || bytes.length < 1) return null;
  return bytes[0] - 40;
}

/**
 * PID 0104: Calculated Engine Load (%) = (A * 100) / 255
 */
export function parseEngineLoad(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.ENGINE_LOAD);
  if (!bytes || bytes.length < 1) return null;
  return Math.round((bytes[0] * 100) / 255);
}

/**
 * PID 0111: Throttle Position (%) = (A * 100) / 255
 */
export function parseThrottlePosition(raw: string): number | null {
  const bytes = extractMode01Bytes(raw, OBD_PIDS.THROTTLE_POS);
  if (!bytes || bytes.length < 1) return null;
  return Math.round((bytes[0] * 100) / 255);
}

/**
 * ATRV: Parses battery voltage string (e.g. "14.1V" -> 14.1)
 */
export function parseBatteryVoltage(raw: string): number | null {
  const match = raw.match(/(\d{1,2}(?:\.\d{1,2})?)\s*V?/i);
  if (!match) return null;
  const val = parseFloat(match[1]);
  return Number.isFinite(val) ? Number(val.toFixed(1)) : null;
}

/**
 * Estimates MAF (g/s) using the Speed-Density method when the ECU only provides MAP (010B),
 * e.g. Peugeot 206 1.4i (KFW / TU3JP, 1.360 L displacement).
 *
 * IMAP = (RPM * MAP) / IAT_K / 2
 * MAF  = (IMAP / 60) * (VE / 100) * V_d * (MM_air / R)
 */
export function estimateMafFromMap(
  mapKpa: number,
  rpm: number,
  intakeTempC: number = 28,
  displacementLiters: number = 1.36,
  volumetricEfficiencyPct: number = 82
): number {
  if (rpm <= 0 || mapKpa <= 0) return 0;
  const iatKelvin = Math.max(220, intakeTempC + 273.15);
  const imap = (rpm * mapKpa) / iatKelvin / 2;
  const airMolarMassOverR = 28.97 / 8.314; // ~3.48448
  const maf = (imap / 60) * (volumetricEfficiencyPct / 100) * displacementLiters * airMolarMassOverR;
  return Number(Math.max(0, maf).toFixed(2));
}

/**
 * Calculates instantaneous fuel consumption from MAF (g/s) and vehicle speed (km/h)
 * per PRD FR6 stoichiometric petrol formula (14.7:1, 745 g/l).
 */
export function calculateFuelConsumptionFromMaf(
  mafGramsPerSec: number,
  speedKmh: number
): { lPer100Km: number; lPerHour: number } {
  if (mafGramsPerSec <= 0) {
    return { lPer100Km: 0, lPerHour: 0 };
  }
  const fuelGramsPerSec = mafGramsPerSec / 14.7;
  const fuelLitersPerSec = fuelGramsPerSec / 745;
  const lPerHour = Number((fuelLitersPerSec * 3600).toFixed(2));
  const lPer100Km =
    speedKmh > 2 ? Number(((lPerHour / speedKmh) * 100).toFixed(1)) : 0;
  return { lPer100Km, lPerHour };
}

/**
 * Parses Mode 03 response (43 ...) into standard SAE DTC strings (e.g. "P0300", "P0420").
 */
export function parseDtcResponse(raw: string): string[] {
  if (!raw) return [];
  const err = classifyELMError(raw);
  if (err.isError) return [];

  const dtcPrefixMap = ['P', 'C', 'B', 'U'];
  const codes = new Set<string>();
  const lines = cleanELMResponse(raw).split('\n');

  for (const line of lines) {
    const hexOnly = line.replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
    const idx = hexOnly.indexOf('43');
    if (idx === -1) continue;

    let payload = hexOnly.slice(idx + 2);
    // ISO 15765-4 CAN responses may include a 1-byte DTC count after 43 when payload length is odd in bytes
    if (payload.length >= 6 && payload.length % 4 === 2) {
      payload = payload.slice(2);
    }

    for (let i = 0; i + 3 < payload.length; i += 4) {
      const chunk = payload.slice(i, i + 4);
      if (chunk === '0000') continue;

      const firstByte = parseInt(chunk.slice(0, 2), 16);
      if (Number.isNaN(firstByte)) continue;

      const prefixIdx = (firstByte & 0xc0) >> 6;
      const secondChar = ((firstByte & 0x30) >> 4).toString(16).toUpperCase();
      const thirdChar = (firstByte & 0x0f).toString(16).toUpperCase();
      const rest = chunk.slice(2, 4);

      const dtc = `${dtcPrefixMap[prefixIdx]}${secondChar}${thirdChar}${rest}`;
      codes.add(dtc);
    }
  }

  return Array.from(codes);
}

/**
 * Formats a Mode 01 response for simulation or testing purposes.
 */
export function encodeMode01Response(pidHex: string, bytes: number[]): string {
  const hexBytes = bytes
    .map((b) => Math.max(0, Math.min(255, Math.round(b))).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
  return `41 ${pidHex.toUpperCase()} ${hexBytes}`;
}

/**
 * ELM327 Protocol Controller.
 * Manages serialized AT/PID command execution, initialization, live PID polling,
 * and bus fault tolerance over any OBDTransport (BLE or Mock).
 */
export class ELM327Controller {
  private transport: OBDTransport;
  private logListener?: OBDLogListener;
  private commandQueue: Promise<unknown> = Promise.resolve();
  private mafSupported: boolean | null = null;
  private consecutiveNoDataCount = 0;
  private logSeq = 0;

  constructor(transport: OBDTransport, logListener?: OBDLogListener) {
    this.transport = transport;
    this.logListener = logListener;
  }

  public setLogListener(listener?: OBDLogListener): void {
    this.logListener = listener;
  }

  private emitLog(direction: OBDLogEntry['direction'], message: string): void {
    if (!this.logListener) return;
    this.logSeq += 1;
    const now = new Date();
    const timestamp = now.toTimeString().slice(0, 8);
    this.logListener({
      id: `${now.getTime()}-${this.logSeq}`,
      timestamp,
      direction,
      message,
    });
  }

  /**
   * Queues a single command so ELM327 never receives overlapping requests.
   */
  public enqueueCommand(command: string, timeoutMs: number = 2000): Promise<string> {
    const task = this.commandQueue.then(async () => {
      if (!this.transport.isConnected()) {
        throw new Error('OBD adaptér není připojen.');
      }
      this.emitLog('tx', command);
      try {
        const response = await this.transport.sendCommand(command, timeoutMs);
        const cleaned = cleanELMResponse(response);
        this.emitLog('rx', cleaned || '(prázdná odpověď)');
        return response;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.emitLog('error', `${command} -> ${msg}`);
        throw err;
      }
    });

    // Keep queue alive even if one command fails
    this.commandQueue = task.catch(() => undefined);
    return task;
  }

  /**
   * Runs the full ELM327 AT initialization sequence (ATZ, ATE0, ATL0, ATS0, ATH0, ATSP0),
   * then reads adapter version (ATI), protocol (ATDP), and battery voltage (ATRV).
   */
  public async initialize(): Promise<ELM327InitResult> {
    this.mafSupported = null;
    this.consecutiveNoDataCount = 0;

    const steps: ELM327InitStep[] = [];
    let adapterVersion = 'ELM327';
    let protocol = 'AUTO (OBD-II)';
    let batteryVoltage: number | undefined;

    this.emitLog('info', `Spouštím inicializaci ELM327 (${this.transport.name})...`);

    for (const step of ELM327_INIT_COMMANDS) {
      try {
        const raw = await this.enqueueCommand(step.command, step.timeoutMs);
        const cleaned = cleanELMResponse(raw);
        const upper = cleaned.toUpperCase();

        const isOk =
          step.command === 'ATZ'
            ? upper.includes('ELM') || upper.includes('OK') || cleaned.length > 0
            : upper.includes('OK') || !classifyELMError(raw).isError;

        if (step.command === 'ATZ' && cleaned) {
          adapterVersion = cleaned.split('\n')[0];
        }

        steps.push({
          command: step.command,
          description: step.description,
          response: cleaned || 'OK',
          ok: isOk,
        });

        if (!isOk && step.required) {
          return {
            success: false,
            adapterVersion,
            protocol,
            steps,
            errorMessage: `Příkaz ${step.command} selhal: ${cleaned || 'bez odpovědi'}`,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        steps.push({
          command: step.command,
          description: step.description,
          response: msg,
          ok: false,
        });
        if (step.required) {
          return {
            success: false,
            adapterVersion,
            protocol,
            steps,
            errorMessage: `Inicializace selhala na ${step.command}: ${msg}`,
          };
        }
      }
    }

    // Optional info queries (non-fatal)
    try {
      const ati = cleanELMResponse(await this.enqueueCommand('ATI', 1500));
      if (ati && !classifyELMError(ati).isError) {
        adapterVersion = ati.split('\n')[0];
      }
    } catch {
      // Ignore optional ATI failure
    }

    try {
      const atdp = cleanELMResponse(await this.enqueueCommand('ATDP', 1500));
      if (atdp && !classifyELMError(atdp).isError) {
        protocol = atdp.split('\n')[0];
      }
    } catch {
      // Ignore optional ATDP failure
    }

    try {
      const atrv = cleanELMResponse(await this.enqueueCommand('ATRV', 1500));
      const parsedV = parseBatteryVoltage(atrv);
      if (parsedV !== null) {
        batteryVoltage = parsedV;
      }
    } catch {
      // Ignore optional ATRV failure
    }

    this.emitLog('info', `Inicializace dokončena: ${adapterVersion} • ${protocol}`);

    return {
      success: true,
      adapterVersion,
      protocol,
      batteryVoltage,
      steps,
    };
  }

  /**
   * Polls core live engine metrics: RPM (010C), Speed (010D), Coolant Temp (0105),
   * plus MAP (010B) / MAF (0110) and Intake Air Temp (010F).
   * Returns `ignitionOff: true` if the ECU stops responding gracefully.
   */
  public async pollLiveMetrics(previous?: OBDLiveMetrics): Promise<{
    metrics: OBDLiveMetrics;
    ignitionOff: boolean;
  }> {
    let validReadings = 0;

    const rpmRaw = await this.enqueueCommand(OBD_PIDS.RPM, 1500).catch(() => '');
    const rpm = parseRpm(rpmRaw);
    if (rpm !== null) validReadings += 1;

    const speedRaw = await this.enqueueCommand(OBD_PIDS.SPEED, 1500).catch(() => '');
    const speed = parseSpeed(speedRaw);
    if (speed !== null) validReadings += 1;

    const coolantRaw = await this.enqueueCommand(OBD_PIDS.COOLANT_TEMP, 1500).catch(() => '');
    const coolantTemp = parseCoolantTemp(coolantRaw);
    if (coolantTemp !== null) validReadings += 1;

    const mapRaw = await this.enqueueCommand(OBD_PIDS.MAP_PRESSURE, 1500).catch(() => '');
    const mapPressure = parseMapPressure(mapRaw);
    if (mapPressure !== null) validReadings += 1;

    let mafAirFlow: number | null = null;
    if (this.mafSupported !== false) {
      const mafRaw = await this.enqueueCommand(OBD_PIDS.MAF_AIRFLOW, 1500).catch(() => '');
      mafAirFlow = parseMafAirFlow(mafRaw);
      if (mafAirFlow !== null) {
        this.mafSupported = true;
        validReadings += 1;
      } else if (classifyELMError(mafRaw).kind === 'no_data') {
        // ECU does not support direct MAF (e.g. Peugeot 206 1.4i KFW uses MAP sensor)
        this.mafSupported = false;
        this.emitLog('info', 'PID 0110 (MAF) není podporován ECU – přepínám na výpočet z MAP (010B).');
      }
    }

    const iatRaw = await this.enqueueCommand(OBD_PIDS.INTAKE_AIR_TEMP, 1500).catch(() => '');
    const intakeAirTemp = parseIntakeAirTemp(iatRaw) ?? previous?.intakeAirTemp ?? 28;

    // Detect ignition-off / ECU asleep without crashing
    if (validReadings === 0) {
      this.consecutiveNoDataCount += 1;
      const ignitionOff = this.consecutiveNoDataCount >= 2;
      if (ignitionOff) {
        this.emitLog('info', 'ECU neodpovídá (vypnuté zapalování?) – čekám na obnovení spojení.');
      }
      return {
        metrics: {
          rpm: 0,
          speed: 0,
          coolantTemp: previous?.coolantTemp ?? 0,
          mapPressure: 0,
          mafAirFlow: 0,
          intakeAirTemp,
          currentConsumptionLPer100Km: 0,
          idleConsumptionLPerHour: 0,
          batteryVoltage: previous?.batteryVoltage,
          timestamp: Date.now(),
        },
        ignitionOff,
      };
    }

    this.consecutiveNoDataCount = 0;

    const resolvedRpm = rpm ?? previous?.rpm ?? 0;
    const resolvedSpeed = speed ?? previous?.speed ?? 0;
    const resolvedCoolant = coolantTemp ?? previous?.coolantTemp ?? 0;
    const resolvedMap = mapPressure ?? previous?.mapPressure ?? 35;

    const resolvedMaf =
      mafAirFlow !== null
        ? mafAirFlow
        : estimateMafFromMap(resolvedMap, resolvedRpm, intakeAirTemp);

    const { lPer100Km, lPerHour } = calculateFuelConsumptionFromMaf(resolvedMaf, resolvedSpeed);

    return {
      metrics: {
        rpm: resolvedRpm,
        speed: resolvedSpeed,
        coolantTemp: resolvedCoolant,
        mapPressure: resolvedMap,
        mafAirFlow: resolvedMaf,
        intakeAirTemp,
        currentConsumptionLPer100Km: lPer100Km,
        idleConsumptionLPerHour: lPerHour,
        batteryVoltage: previous?.batteryVoltage,
        timestamp: Date.now(),
      },
      ignitionOff: false,
    };
  }

  /**
   * Reads stored Diagnostic Trouble Codes (Mode 03).
   */
  public async readDtcCodes(): Promise<OBDDiagnosticCode[]> {
    const raw = await this.enqueueCommand(OBD_PIDS.READ_DTC, 3000);
    const codes = parseDtcResponse(raw);
    return codes.map(lookupDtcInfo);
  }

  /**
   * Clears stored DTCs and turns off MIL (Mode 04).
   */
  public async clearDtcCodes(): Promise<boolean> {
    const raw = await this.enqueueCommand(OBD_PIDS.CLEAR_DTC, 3000);
    const upper = cleanELMResponse(raw).toUpperCase();
    return upper.includes('44') || upper.includes('OK');
  }
}
