// Shared helpers for produit counter movements.
// Used by commandeController and venteController.

class InsufficientStockError extends Error {
  constructor(produit, deficit, field) {
    const friendly =
      field === 'available'          ? 'available stock' :
      field === 'quantity'           ? 'on-hand stock'   :
      /* quantityInProgress */         'reservations';
    super(`Not enough ${friendly} for "${produit.productName}" — short by ${deficit}`);
    this.name    = 'InsufficientStockError';
    this.status  = 400;
    this.produit = produit;
    this.deficit = deficit;
    this.field   = field;
  }
}

const accumulate = (map, produitId, delta) => {
  const cur = map.get(produitId) || { quantity: 0, quantityInProgress: 0, quantityDelivered: 0 };
  cur.quantity           += delta.quantity           || 0;
  cur.quantityInProgress += delta.quantityInProgress || 0;
  cur.quantityDelivered  += delta.quantityDelivered  || 0;
  map.set(produitId, cur);
};

// Verify each affected produit will still satisfy the ledger invariants
// after the deltas are applied. Throws InsufficientStockError on the first
// violation so the surrounding transaction rolls back cleanly.
async function assertStockDeltas(tx, deltaMap) {
  const ids = [...deltaMap.keys()];
  if (!ids.length) return;

  const produits = await tx.produit.findMany({
    where : { id: { in: ids } },
    select: { id: true, productName: true, quantity: true, quantityInProgress: true },
  });

  for (const p of produits) {
    const d = deltaMap.get(p.id);
    const newQty    = p.quantity           + (d.quantity           || 0);
    const newInProg = p.quantityInProgress + (d.quantityInProgress || 0);

    if (newQty < 0)              throw new InsufficientStockError(p, -newQty,             'quantity');
    if (newInProg < 0)           throw new InsufficientStockError(p, -newInProg,          'quantityInProgress');
    if (newQty - newInProg < 0)  throw new InsufficientStockError(p, newInProg - newQty,  'available');
  }
}

// Map a per-produit delta to a stock-movement audit action.
// pending/in_progress reservations  → STOCK_RESERVE / STOCK_RELEASE
// completed deliveries (commande / vente) → STOCK_CONSUME / STOCK_RETURN
// pending→completed transitions touch both buckets; we tag it CONSUME
// because the dominant business event is the delivery (and the before/after
// snapshot still shows both counters changing).
function stockActionFromDelta(d) {
  const dQty    = d.quantity           || 0;
  const dInProg = d.quantityInProgress || 0;
  const dDeliv  = d.quantityDelivered  || 0;

  if (dDeliv > 0)                       return 'STOCK_CONSUME';
  if (dDeliv < 0)                       return 'STOCK_RETURN';
  if (dInProg > 0)                      return 'STOCK_RESERVE';
  if (dInProg < 0)                      return 'STOCK_RELEASE';
  if (dQty    !== 0)                    return 'STOCK_ADJUST';
  return null;
}

// Apply deltas to each produit and emit one audit-log entry per produit
// inside the same transaction (rolls back together on failure).
async function applyStockDeltas(tx, deltaMap, { user, ip, cause }) {
  if (!deltaMap.size) return;

  const ids = [...deltaMap.keys()];
  const beforeMap = new Map(
    (await tx.produit.findMany({
      where : { id: { in: ids } },
      select: { id: true, productName: true, quantity: true, quantityInProgress: true, quantityDelivered: true },
    })).map(p => [p.id, p]),
  );

  for (const [produitId, d] of deltaMap) {
    const data = {};
    if (d.quantity)           data.quantity           = { increment: d.quantity };
    if (d.quantityInProgress) data.quantityInProgress = { increment: d.quantityInProgress };
    if (d.quantityDelivered)  data.quantityDelivered  = { increment: d.quantityDelivered };
    if (!Object.keys(data).length) continue;

    const b = beforeMap.get(produitId);
    await tx.produit.update({ where: { id: produitId }, data });

    const action = stockActionFromDelta(d);
    if (!action) continue;

    await tx.auditLog.create({
      data: {
        userId   : user.id,
        userName : user.name,
        userRole : user.role,
        companyId: user.companyId ?? null,
        action,
        entity   : 'Produit',
        entityId : String(produitId),
        before   : {
          productName       : b.productName,
          quantity          : b.quantity,
          quantityInProgress: b.quantityInProgress,
          quantityDelivered : b.quantityDelivered,
        },
        after    : {
          productName       : b.productName,
          quantity          : b.quantity           + (d.quantity           || 0),
          quantityInProgress: b.quantityInProgress + (d.quantityInProgress || 0),
          quantityDelivered : b.quantityDelivered  + (d.quantityDelivered  || 0),
          cause,
        },
        ip: ip ?? null,
      },
    });
  }
}

module.exports = {
  InsufficientStockError,
  accumulate,
  assertStockDeltas,
  applyStockDeltas,
};
