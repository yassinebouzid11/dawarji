import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThermalPrinter } from '@finan-me/react-native-thermal-printer';
import { Commande } from '../types';
import { buildCommandeTicket } from './ticket';

const STORAGE_KEY = 'printer.saved';
const PAPER_WIDTH_MM = 80; // MHT-P8003 is an 80mm printer (72mm / 576 dots per line)

export interface SavedPrinter {
  name: string;
  address: string; // normalized, e.g. "bt:AA:BB:CC:DD:EE:FF"
}

// scanDevices() returns raw MACs for classic printers; printReceipt() wants a
// scheme-prefixed address. Normalize once, here, so the rest of the app only
// ever deals with "bt:MAC" form.
const normalizeAddress = (address: string, deviceType?: string): string => {
  if (/^(bt|ble|lan):/i.test(address)) return address;
  return deviceType === 'ble' ? `ble:${address}` : `bt:${address}`;
};

// Asks for the runtime Bluetooth permissions Android requires before we can
// enumerate paired devices or open a socket. iOS prompts automatically on first
// use, so it's a no-op there. Returns whether we're cleared to proceed.
export async function ensureBluetoothPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  if (Number(Platform.Version) >= 31) {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ]);
    return (
      granted['android.permission.BLUETOOTH_CONNECT'] === 'granted' &&
      granted['android.permission.BLUETOOTH_SCAN'] === 'granted'
    );
  }

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

// Lists Bluetooth printers. NOTE: this library's scanDevices() promise resolves
// with only { success }, NOT the device lists — those are delivered via events.
// So we subscribe first, then kick off the scan: bonded devices arrive almost
// immediately via ALREADY_PAIRED; nearby unpaired ones trickle in via FOUND /
// DISCOVER_DONE during the ~12s active scan. We resolve a few seconds after the
// paired list lands so the user isn't stuck for the whole scan.
export function listPairedPrinters(): Promise<SavedPrinter[]> {
  return new Promise((resolve, reject) => {
    const devices = new Map<string, SavedPrinter>();
    const subs: { remove: () => void }[] = [];
    let settled = false;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    let hardTimer: ReturnType<typeof setTimeout> | undefined;

    const ingest = (json?: string) => {
      if (!json) return;
      try {
        const parsed = JSON.parse(json);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const d of list) {
          if (!d?.address) continue;
          const address = normalizeAddress(d.address, d.deviceType);
          devices.set(address, { name: d.name || d.address, address });
        }
      } catch { /* ignore malformed payloads */ }
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (hardTimer) clearTimeout(hardTimer);
      subs.forEach((s) => s.remove());
      ThermalPrinter.stopScanDevices().catch(() => {});
      resolve([...devices.values()]);
    };

    subs.push(ThermalPrinter.addDiscoveryEventListener(
      ThermalPrinter.EVENT_DEVICE_ALREADY_PAIRED,
      (data: any) => {
        ingest(data?.devices);
        // Bonded list is in; give active discovery a short window to also surface
        // nearby unpaired printers, then resolve.
        if (!graceTimer) graceTimer = setTimeout(finish, 4000);
      },
    ));
    subs.push(ThermalPrinter.addDiscoveryEventListener(
      ThermalPrinter.EVENT_DEVICE_FOUND,
      (data: any) => ingest(data?.device),
    ));
    subs.push(ThermalPrinter.addDiscoveryEventListener(
      ThermalPrinter.EVENT_DEVICE_DISCOVER_DONE,
      (data: any) => { ingest(data?.paired); ingest(data?.found); finish(); },
    ));

    hardTimer = setTimeout(finish, 16000); // absolute safety net

    ThermalPrinter.scanDevices().catch((e) => {
      if (settled) return;
      settled = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (hardTimer) clearTimeout(hardTimer);
      subs.forEach((s) => s.remove());
      reject(e);
    });
  });
}

export async function getSavedPrinter(): Promise<SavedPrinter | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedPrinter;
  } catch {
    return null;
  }
}

export async function savePrinter(printer: SavedPrinter): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(printer));
}

export async function clearSavedPrinter(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export class NoPrinterError extends Error {
  constructor() {
    super('No printer selected');
    this.name = 'NoPrinterError';
  }
}

// Prints a commande to the saved printer. Throws NoPrinterError when none is
// configured (the UI catches this to open the picker) and surfaces the library's
// per-printer error otherwise.
export async function printCommande(
  commande: Commande,
  companyName?: string,
  printerOverride?: SavedPrinter,
): Promise<void> {
  const printer = printerOverride ?? (await getSavedPrinter());
  if (!printer) throw new NoPrinterError();

  const document = buildCommandeTicket(commande, companyName);

  const result = await ThermalPrinter.printReceipt({
    printers: [
      {
        address: printer.address,
        options: { paperWidthMm: PAPER_WIDTH_MM, encoding: 'utf8', marginMm: 1 },
      },
    ],
    documents: [document],
  });

  if (!result.success) {
    const err = result.results.get(printer.address)?.error;
    throw new Error(err?.message || 'Printing failed');
  }
}
