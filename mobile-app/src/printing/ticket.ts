import { ThermalPrinter } from '@finan-me/react-native-thermal-printer';
import { Commande } from '../types';

// The library's structured document model. One ticket = an array of these nodes.
type Node = ThermalPrinter.Node;

const STATUS_LABEL: Record<string, string> = {
  pending    : 'En attente',
  in_progress: 'En cours',
  completed  : 'Livree',
  cancelled  : 'Annulee',
};

const money = (n: number | string | null | undefined) =>
  `${Number(n ?? 0).toFixed(3)} TND`;

// Builds the receipt document for one commande. Pure — no I/O, no native calls —
// so it's trivial to unit-test and to preview. The printer service feeds the
// result straight into ThermalPrinter.printReceipt().
//
// Tuned for 58mm paper (≈32 chars/line). Labels are kept ASCII-only because the
// cheap thermal heads garble accented glyphs; product names come from data and
// are printed as-is.
export function buildCommandeTicket(commande: Commande, companyName?: string): Node[] {
  const items = commande.commandeProduits ?? [];

  const rows: string[][] = items.map((cp) => {
    const name = cp.produit?.productName || `Produit #${cp.produitId}`;
    const unit = cp.produit?.unitPrice;
    const lineTotal = unit != null ? Number(unit) * cp.quantity : null;
    return [name, `x${cp.quantity}`, lineTotal != null ? lineTotal.toFixed(3) : '-'];
  });

  const doc: Node[] = [
    // ---- Header ----
    { type: 'text', content: companyName || 'DAWARJI', style: { align: 'center', bold: true, size: 2 } },
    { type: 'text', content: 'Ticket de livraison', style: { align: 'center' } },
    { type: 'line' },

    // ---- Order meta ----
    { type: 'columns', columns: [
      { content: 'Commande', width: 45 },
      { content: `#${commande.id}`, width: 55, align: 'right', style: { bold: true } },
    ] },
    { type: 'columns', columns: [
      { content: 'Date', width: 45 },
      { content: String(commande.date ?? ''), width: 55, align: 'right' },
    ] },
    { type: 'columns', columns: [
      { content: 'Statut', width: 45 },
      { content: STATUS_LABEL[commande.status] || commande.status, width: 55, align: 'right' },
    ] },
    { type: 'line' },
  ];

  // ---- Client ----
  if (commande.client) {
    doc.push({ type: 'text', content: 'Client', style: { bold: true } });
    if (commande.client.name)    doc.push({ type: 'text', content: commande.client.name });
    if (commande.client.phone)   doc.push({ type: 'text', content: `Tel: ${commande.client.phone}` });
    if (commande.client.address) doc.push({ type: 'text', content: commande.client.address });
    doc.push({ type: 'line' });
  }

  // ---- Items ----
  if (rows.length > 0) {
    doc.push({
      type: 'table',
      headers: ['Article', 'Qte', 'Total'],
      rows,
      columnWidths: [54, 14, 32],
      alignments: ['left', 'center', 'right'],
    });
    doc.push({ type: 'line' });
  }

  // ---- Total ----
  doc.push({ type: 'columns', columns: [
    { content: 'TOTAL', width: 40, style: { bold: true } },
    { content: money(commande.totalPrice), width: 60, align: 'right', style: { bold: true } },
  ] });

  // ---- Notes ----
  if (commande.description) {
    doc.push({ type: 'line' });
    doc.push({ type: 'text', content: commande.description, style: { align: 'left' } });
  }

  // ---- Footer ----
  doc.push({ type: 'feed', lines: 1 });
  doc.push({ type: 'text', content: 'Merci pour votre confiance', style: { align: 'center' } });
  doc.push({ type: 'feed', lines: 2 });
  doc.push({ type: 'cut' });

  return doc;
}
