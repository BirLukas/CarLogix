import { PermissionsAndroid, Platform } from 'react-native';
import { BLEDeviceInfo, GATTProfileInfo, OBDTransport } from './types';

// Pure JS Base64 helpers (no Node Buffer dependency in React Native)
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeAsciiToBase64(input: string): string {
  let output = '';
  let i = 0;
  while (i < input.length) {
    const c1 = input.charCodeAt(i++) & 0xff;
    const hasC2 = i < input.length;
    const c2 = hasC2 ? input.charCodeAt(i++) & 0xff : 0;
    const hasC3 = i < input.length;
    const c3 = hasC3 ? input.charCodeAt(i++) & 0xff : 0;

    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (c2 >> 4);
    const e3 = hasC2 ? ((c2 & 15) << 2) | (c3 >> 6) : 64;
    const e4 = hasC3 ? c3 & 63 : 64;

    output +=
      BASE64_CHARS.charAt(e1) +
      BASE64_CHARS.charAt(e2) +
      (e3 === 64 ? '=' : BASE64_CHARS.charAt(e3)) +
      (e4 === 64 ? '=' : BASE64_CHARS.charAt(e4));
  }
  return output;
}

export function decodeBase64ToAscii(base64: string): string {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  let output = '';
  let i = 0;
  while (i < clean.length) {
    const e1 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const e2 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const e3 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const e4 = BASE64_CHARS.indexOf(clean.charAt(i++));

    if (e1 < 0 || e2 < 0) break;

    const c1 = (e1 << 2) | (e2 >> 4);
    output += String.fromCharCode(c1);

    if (e3 >= 0) {
      const c2 = ((e2 & 15) << 4) | (e3 >> 2);
      output += String.fromCharCode(c2);
    }
    if (e4 >= 0) {
      const c3 = ((e3 & 3) << 6) | e4;
      output += String.fromCharCode(c3);
    }
  }
  return output;
}

interface KnownGATTProfile {
  label: string;
  serviceMatch: string;
  notifyMatch: string;
  writeMatch: string;
}

/**
 * Known BLE GATT profiles for Vgate iCar Pro BLE 4.0 and compatible ELM327 adapters.
 */
const KNOWN_OBD_GATT_PROFILES: KnownGATTProfile[] = [
  {
    label: 'Vgate iCar Pro (18F0)',
    serviceMatch: '18f0',
    notifyMatch: '2af0',
    writeMatch: '2af1',
  },
  {
    label: 'ELM327 BLE (FFF0)',
    serviceMatch: 'fff0',
    notifyMatch: 'fff1',
    writeMatch: 'fff2',
  },
  {
    label: 'HM-10 / Generic BLE Serial (FFE0)',
    serviceMatch: 'ffe0',
    notifyMatch: 'ffe1',
    writeMatch: 'ffe1',
  },
  {
    label: 'Vlink / Veepeak (E7810A71)',
    serviceMatch: 'e7810a71',
    notifyMatch: 'bef8d6c9',
    writeMatch: 'bef8d6c9',
  },
  {
    label: 'Nordic UART Service (NUS)',
    serviceMatch: '6e400001',
    notifyMatch: '6e400003',
    writeMatch: '6e400002',
  },
];

const OBD_NAME_REGEX = /vgate|icar|obd|elm|vlink|veepeak|carista|konnwei|bafx|viecar|v-link/i;

function normalizeUuid(uuid: string): string {
  return uuid.toLowerCase().trim();
}

function isLikelyOBDDevice(name?: string | null, localName?: string | null, serviceUUIDs?: string[] | null): boolean {
  const combinedName = `${name || ''} ${localName || ''}`;
  if (OBD_NAME_REGEX.test(combinedName)) return true;

  if (serviceUUIDs && serviceUUIDs.length > 0) {
    return serviceUUIDs.some((uuid) => {
      const low = normalizeUuid(uuid);
      return KNOWN_OBD_GATT_PROFILES.some((p) => low.includes(p.serviceMatch));
    });
  }
  return false;
}

// Lazy singleton for BleManager so Expo Go / Web never crash on import
let cachedManager: any = null;
let bleLoadError: string | null = null;

export function isNativeBleAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  return getBleManager() !== null;
}

export function getBleUnavailableReason(): string {
  if (Platform.OS === 'web') {
    return 'Bluetooth Low Energy není podporováno ve webovém prohlížeči.';
  }
  if (bleLoadError) return bleLoadError;
  return 'Nativní BLE modul (react-native-ble-plx) vyžaduje Development Build nebo APK (v Expo Go použijte Simulační režim).';
}

function getBleManager(): any | null {
  if (Platform.OS === 'web') return null;
  if (cachedManager) return cachedManager;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const blePlx = require('react-native-ble-plx');
    if (!blePlx || !blePlx.BleManager) {
      bleLoadError = 'Knihovna react-native-ble-plx není správně nalinkována.';
      return null;
    }
    cachedManager = new blePlx.BleManager();
    return cachedManager;
  } catch (err) {
    bleLoadError =
      'Nativní BLE modul není v tomto prostředí dostupný (v Expo Go použijte Simulační režim nebo sestavte APK přes EAS Build).';
    return null;
  }
}

/**
 * Requests Android Bluetooth & Location runtime permissions (supports Android 12+ API 31+ and older).
 */
export async function requestBlePermissions(): Promise<{ granted: boolean; message?: string }> {
  if (Platform.OS === 'web') {
    return { granted: false, message: 'BLE není na webu dostupné.' };
  }
  if (Platform.OS !== 'android') {
    return { granted: true };
  }

  try {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10) || 31;

    if (apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      const scanOk = results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED;
      const connectOk = results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED;

      if (!scanOk || !connectOk) {
        return {
          granted: false,
          message: 'Pro vyhledání a párování OBD-II adaptéru povolte oprávnění Bluetooth (Skenování a Připojení).',
        };
      }
      return { granted: true };
    }

    const locResult = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
      title: 'Oprávnění pro Bluetooth skenování',
      message: 'Android vyžaduje přístup k poloze pro vyhledávání okolních BLE OBD-II adaptérů.',
      buttonPositive: 'Povolit',
      buttonNegative: 'Zrušit',
    });

    if (locResult !== PermissionsAndroid.RESULTS.GRANTED) {
      return {
        granted: false,
        message: 'Bez oprávnění polohy nemůže Android vyhledat BLE adaptéry.',
      };
    }

    return { granted: true };
  } catch (err) {
    return {
      granted: false,
      message: `Chyba při vyžádání Bluetooth oprávnění: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Scans for nearby BLE devices and reports discovered devices via callback.
 */
export async function scanBleDevices(
  onDeviceFound: (device: BLEDeviceInfo) => void,
  durationMs: number = 10000
): Promise<() => void> {
  const manager = getBleManager();
  if (!manager) {
    throw new Error(getBleUnavailableReason());
  }

  const perm = await requestBlePermissions();
  if (!perm.granted) {
    throw new Error(perm.message || 'Oprávnění Bluetooth nebyla udělena.');
  }

  const state = await manager.state();
  if (state !== 'PoweredOn') {
    throw new Error(
      state === 'PoweredOff'
        ? 'Bluetooth je vypnuté. Zapněte Bluetooth na telefonu a zkuste to znovu.'
        : `Bluetooth adaptér není připraven (stav: ${state}).`
    );
  }

  const seen = new Map<string, BLEDeviceInfo>();
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      manager.stopDeviceScan();
    } catch {
      // Ignore stop errors
    }
  };

  manager.startDeviceScan(null, { allowDuplicates: false }, (error: any, device: any) => {
    if (error) {
      stop();
      return;
    }
    if (!device || !device.id) return;

    const displayName = device.name || device.localName || '';
    const isObd = isLikelyOBDDevice(device.name, device.localName, device.serviceUUIDs);

    // Filter out unnamed non-OBD noise devices so the list stays usable
    if (!displayName && !isObd) return;

    const info: BLEDeviceInfo = {
      id: device.id,
      name: displayName || `BLE Zařízení (${device.id.slice(-5)})`,
      localName: device.localName,
      rssi: typeof device.rssi === 'number' ? device.rssi : null,
      isLikelyOBD: isObd,
      serviceUUIDs: Array.isArray(device.serviceUUIDs) ? device.serviceUUIDs : undefined,
    };

    seen.set(device.id, info);
    onDeviceFound(info);
  });

  const timer = setTimeout(() => {
    stop();
  }, durationMs);

  return () => {
    clearTimeout(timer);
    stop();
  };
}

/**
 * Real BLE GATT Transport for Vgate iCar Pro BLE 4.0 and compatible ELM327 adapters.
 */
export class BleOBDTransport implements OBDTransport {
  public readonly name: string;
  public readonly isSimulated = false;
  public readonly deviceId: string;

  private device: any = null;
  private gattProfile: GATTProfileInfo | null = null;
  private notifySub: any = null;
  private disconnectSub: any = null;
  private connected = false;

  // Incoming chunk buffer waiting for ELM327 '>' prompt
  private rxBuffer = '';
  private pendingResolve: ((value: string) => void) | null = null;
  private pendingReject: ((reason?: unknown) => void) | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  private disconnectListeners = new Set<(reason?: string) => void>();

  constructor(deviceId: string, deviceName: string) {
    this.deviceId = deviceId;
    this.name = deviceName || 'Vgate iCar Pro BLE';
  }

  public getGattProfile(): GATTProfileInfo | null {
    return this.gattProfile;
  }

  public isConnected(): boolean {
    return this.connected && this.device !== null && this.gattProfile !== null;
  }

  public onDisconnect(listener: (reason?: string) => void): () => void {
    this.disconnectListeners.add(listener);
    return () => {
      this.disconnectListeners.delete(listener);
    };
  }

  /**
   * Connects to the BLE device, discovers all GATT services/characteristics,
   * locates the ELM327 serial RX/TX characteristics, and starts notifications.
   */
  public async connect(): Promise<GATTProfileInfo> {
    const manager = getBleManager();
    if (!manager) {
      throw new Error(getBleUnavailableReason());
    }

    const perm = await requestBlePermissions();
    if (!perm.granted) {
      throw new Error(perm.message || 'Oprávnění Bluetooth nebyla udělena.');
    }

    try {
      manager.stopDeviceScan();
    } catch {
      // Ignore
    }

    const connectedDevice = await manager.connectToDevice(this.deviceId, {
      autoConnect: false,
      timeout: 12000,
    });

    // Request larger MTU on Android for faster multi-byte OBD frames
    if (Platform.OS === 'android' && typeof connectedDevice.requestMTU === 'function') {
      try {
        await connectedDevice.requestMTU(185);
      } catch {
        // Non-fatal if adapter rejects MTU negotiation
      }
    }

    await connectedDevice.discoverAllServicesAndCharacteristics();
    const profile = await this.discoverGattProfile(connectedDevice);

    this.device = connectedDevice;
    this.gattProfile = profile;
    this.connected = true;

    // Monitor unexpected adapter removal / power-off
    this.disconnectSub = connectedDevice.onDisconnected((error: any) => {
      const reason = error?.message || 'BLE adaptér byl odpojen';
      this.handleUnexpectedDisconnect(reason);
    });

    // Subscribe to GATT characteristic notifications
    this.notifySub = connectedDevice.monitorCharacteristicForService(
      profile.serviceUUID,
      profile.notifyCharacteristicUUID,
      (error: any, characteristic: any) => {
        if (error) {
          if (this.pendingReject) {
            this.rejectPending(new Error(`BLE chyba čtení: ${error.message || 'neznámá chyba'}`));
          }
          return;
        }
        if (!characteristic?.value) return;
        const chunk = decodeBase64ToAscii(characteristic.value);
        this.handleIncomingChunk(chunk);
      }
    );

    return profile;
  }

  /**
   * Resolves GATT service and RX/TX characteristics (known OBD profiles first, generic fallback second).
   */
  private async discoverGattProfile(device: any): Promise<GATTProfileInfo> {
    const services: any[] = await device.services();
    const serviceChars: Array<{ serviceUUID: string; characteristics: any[] }> = [];

    for (const svc of services) {
      const chars = await svc.characteristics();
      serviceChars.push({ serviceUUID: svc.uuid, characteristics: chars });
    }

    // 1. Try known OBD-II BLE profiles first
    for (const known of KNOWN_OBD_GATT_PROFILES) {
      const matchedService = serviceChars.find((s) =>
        normalizeUuid(s.serviceUUID).includes(known.serviceMatch)
      );
      if (!matchedService) continue;

      const notifyChar = matchedService.characteristics.find(
        (c) =>
          normalizeUuid(c.uuid).includes(known.notifyMatch) &&
          (c.isNotifiable || c.isIndicatable)
      );
      const writeChar = matchedService.characteristics.find(
        (c) =>
          normalizeUuid(c.uuid).includes(known.writeMatch) &&
          (c.isWritableWithResponse || c.isWritableWithoutResponse)
      );

      if (notifyChar && writeChar) {
        return {
          serviceUUID: matchedService.serviceUUID,
          notifyCharacteristicUUID: notifyChar.uuid,
          writeCharacteristicUUID: writeChar.uuid,
          writeWithResponse: Boolean(writeChar.isWritableWithResponse),
          discoveredServicesCount: services.length,
          profileLabel: known.label,
        };
      }
    }

    // 2. Generic fallback: find any non-standard service with both notify & write characteristics
    for (const entry of serviceChars) {
      const normSvc = normalizeUuid(entry.serviceUUID);
      // Skip Generic Access (1800) and Generic Attribute (1801)
      if (normSvc.startsWith('00001800') || normSvc.startsWith('00001801')) continue;

      const notifyChar = entry.characteristics.find((c) => c.isNotifiable || c.isIndicatable);
      const writeChar = entry.characteristics.find(
        (c) => c.isWritableWithResponse || c.isWritableWithoutResponse
      );

      if (notifyChar && writeChar) {
        return {
          serviceUUID: entry.serviceUUID,
          notifyCharacteristicUUID: notifyChar.uuid,
          writeCharacteristicUUID: writeChar.uuid,
          writeWithResponse: Boolean(writeChar.isWritableWithResponse),
          discoveredServicesCount: services.length,
          profileLabel: 'Obecný GATT Serial',
        };
      }
    }

    throw new Error(
      `V zařízení ${this.name} nebyla nalezena kompatibilní GATT sériová služba ELM327 (nalezeno služeb: ${services.length}).`
    );
  }

  private handleIncomingChunk(chunk: string): void {
    this.rxBuffer += chunk;
    if (this.rxBuffer.includes('>')) {
      const fullResponse = this.rxBuffer;
      this.rxBuffer = '';
      this.resolvePending(fullResponse);
    }
  }

  private resolvePending(value: string): void {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    const resolve = this.pendingResolve;
    this.pendingResolve = null;
    this.pendingReject = null;
    if (resolve) resolve(value);
  }

  private rejectPending(err: Error): void {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    const reject = this.pendingReject;
    this.pendingResolve = null;
    this.pendingReject = null;
    if (reject) reject(err);
  }

  public async sendCommand(command: string, timeoutMs: number = 2500): Promise<string> {
    if (!this.isConnected() || !this.device || !this.gattProfile) {
      throw new Error('BLE OBD adaptér není připojen.');
    }

    this.rxBuffer = '';
    const payload = encodeAsciiToBase64(`${command.trim()}\r`);
    const { serviceUUID, writeCharacteristicUUID, writeWithResponse } = this.gattProfile;

    return new Promise<string>((resolve, reject) => {
      this.pendingResolve = resolve;
      this.pendingReject = reject;

      this.pendingTimer = setTimeout(() => {
        const partial = this.rxBuffer;
        this.rxBuffer = '';
        if (partial.trim().length > 0) {
          this.resolvePending(partial);
        } else {
          this.rejectPending(new Error(`Vypršel časový limit odpovědi na příkaz ${command}`));
        }
      }, timeoutMs);

      const writePromise = writeWithResponse
        ? this.device.writeCharacteristicWithResponseForService(
            serviceUUID,
            writeCharacteristicUUID,
            payload
          )
        : this.device.writeCharacteristicWithoutResponseForService(
            serviceUUID,
            writeCharacteristicUUID,
            payload
          );

      writePromise.catch((err: any) => {
        this.rejectPending(
          new Error(`Nepodařilo se odeslat příkaz ${command}: ${err?.message || String(err)}`)
        );
      });
    });
  }

  private handleUnexpectedDisconnect(reason: string): void {
    const wasConnected = this.connected;
    this.cleanupSubscriptions();
    this.connected = false;
    this.device = null;
    this.rejectPending(new Error(reason));

    if (wasConnected) {
      this.disconnectListeners.forEach((cb) => cb(reason));
    }
  }

  private cleanupSubscriptions(): void {
    try {
      this.notifySub?.remove?.();
    } catch {
      // Ignore
    }
    try {
      this.disconnectSub?.remove?.();
    } catch {
      // Ignore
    }
    this.notifySub = null;
    this.disconnectSub = null;
  }

  public async disconnect(): Promise<void> {
    const dev = this.device;
    this.connected = false;
    this.cleanupSubscriptions();
    this.rejectPending(new Error('Spojení bylo ukončeno.'));
    this.device = null;
    this.gattProfile = null;

    if (dev) {
      try {
        await dev.cancelConnection();
      } catch {
        // Ignore already disconnected error
      }
    }
  }
}
