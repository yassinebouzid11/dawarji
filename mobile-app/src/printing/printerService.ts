import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThermalPrinter } from '@finan-me/react-native-thermal-printer';
import { Commande } from '../types';
import { buildCommandeTicket } from './ticket';

const STORAGE_KEY = 'printer.saved';
const PAPER_WIDTH_MM = 58; // cheap 58mm thermal roll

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

// Lists the printers already paired in the phone's Bluetooth settings. We only
// surface `paired` devices — pairing itself is done once in Android settings,
// which is the reliable path for classic SPP thermal printers.
export async function listPairedPrinters(): Promise<SavedPrinter[]> {
  const { paired } = await ThermalPrinter.scanDevices();
  return (paired ?? []).map((d) => ({
    name: d.name || d.address,
    address: normalizeAddress(d.address, d.deviceType),
  }));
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
