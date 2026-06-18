# Ticket printing (Bluetooth thermal printer)

Prints a delivery ticket for a commande to a **Bluetooth Classic (SPP) 58mm ESC/POS** printer
(Zjiang / Goojprt / Munbyn class). Triggered from **Order detail → "Print ticket"**.

## Why this needs a development build

The printer uses a native Bluetooth module (`@finan-me/react-native-thermal-printer`), which is
**not** part of Expo Go. You must run a custom **Expo Development Build** once. After that,
Metro / hot-reload works exactly like Expo Go.

The app is pinned to the **legacy architecture** (`newArchEnabled: false` in `app.json`) because the
printer library is a classic bridge module. Don't flip this on without re-testing printing.

## One-time setup

```bash
npm install -g eas-cli      # if not installed
cd mobile-app
eas login                   # free Expo account
eas build:configure         # links the project (writes the EAS project id)
```

## Build the dev client (Android)

```bash
eas build --profile development --platform android
```

Takes ~10–15 min the first time. Download the resulting `.apk` and install it on the phone
(replaces Expo Go for this project).

## Run day-to-day

```bash
npx expo start --dev-client
```

Open the custom dev-client app on the phone (not Expo Go) and it connects to Metro as usual.

## Pairing & printing

1. Pair the printer **once** in the phone's Android Bluetooth settings.
2. In the app: open an order → **Print ticket**.
   - First time, the printer picker opens — choose your printer. The selection (MAC) is saved in
     AsyncStorage (`printer.saved`) and reused for every future print.
   - Tap **Change** under the button to switch printers later.

## Where the code lives

- `src/printing/ticket.ts` — pure function: `Commande` → structured ESC/POS document (58mm).
- `src/printing/printerService.ts` — runtime permissions, device scan, saved-printer storage, print.
- `src/printing/PrinterPickerModal.tsx` — bottom-sheet device picker.
- `src/screens/CommandeDetailScreen.tsx` — "Print ticket" button + wiring.

## Customizing the ticket

Edit `buildCommandeTicket()` in `src/printing/ticket.ts`. It returns an array of document nodes
(`text`, `line`, `columns`, `table`, `qr`, `barcode`, `feed`, `cut`). Paper width is set by
`PAPER_WIDTH_MM` in `printerService.ts` (currently `80` for the MHT-P8003; use `58` for a 58mm roll).

## IMPORTANT: the printer must be in ESC/POS mode

The MHT-P8003 is a label+receipt printer that ships in **TSPL / Label** mode. It will NOT respond to
the app's receipt commands until you switch its **instruction type to ESC/POS** (sometimes shown as
"ESC.POS — Used for tickets") via the printer's on-device settings button + OLED menu, and set the
paper/printing type to **continuous** (not gap/label). This is a one-time printer setting.

## Notes / gotchas

- Labels in the ticket are kept ASCII (no accents) — cheap thermal heads garble accented glyphs.
  Product names from the DB print as-is.
- iOS Bluetooth Classic needs MFi-certified printers (most cheap ones aren't), so this is
  effectively an **Android** feature. The code is iOS-safe (no crash), it just won't find classic
  printers there.
