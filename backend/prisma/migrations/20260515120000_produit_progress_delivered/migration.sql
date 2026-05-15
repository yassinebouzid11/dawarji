-- AlterTable
ALTER TABLE `stocks`
    ADD COLUMN `quantityInProgress` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `quantityDelivered`  INTEGER NOT NULL DEFAULT 0;

-- Backfill quantityInProgress from active commandes
UPDATE `stocks` p
    LEFT JOIN (
        SELECT cp.produitId, SUM(cp.quantity) AS total
        FROM `commande_produits` cp
        JOIN `commandes` c ON c.id = cp.commandeId
        WHERE c.status IN ('pending', 'in_progress')
        GROUP BY cp.produitId
    ) ip ON ip.produitId = p.id
SET p.quantityInProgress = COALESCE(ip.total, 0);

-- Backfill quantityDelivered from completed commandes + all ventes
UPDATE `stocks` p
    LEFT JOIN (
        SELECT produitId, SUM(qty) AS total FROM (
            SELECT cp.produitId, cp.quantity AS qty
            FROM `commande_produits` cp
            JOIN `commandes` c ON c.id = cp.commandeId
            WHERE c.status = 'completed'
            UNION ALL
            SELECT vp.produitId, vp.quantity AS qty
            FROM `vente_produits` vp
        ) all_deliveries
        GROUP BY produitId
    ) dl ON dl.produitId = p.id
SET p.quantityDelivered = COALESCE(dl.total, 0);

-- Convert legacy quantity ("total ever restocked") to on-hand by subtracting delivered.
-- Active commandes keep their stake via quantityInProgress, not by reducing quantity.
UPDATE `stocks`
SET quantity = GREATEST(quantity - quantityDelivered, 0);
