-- Commande.completedAt — when status was last set to 'completed'.
-- Best-effort backfill for existing rows from updatedAt.
ALTER TABLE `commandes` ADD COLUMN `completedAt` DATETIME(3) NULL;
UPDATE `commandes` SET `completedAt` = `updatedAt` WHERE `status` = 'completed';

-- CommandeProduit.unitPrice — snapshot of produit price at line creation time.
-- Backfill from current produit price (best guess for historical lines).
ALTER TABLE `commande_produits` ADD COLUMN `unitPrice` DOUBLE NOT NULL DEFAULT 0;
UPDATE `commande_produits` cp
    JOIN `stocks` p ON p.id = cp.produitId
SET cp.unitPrice = p.unitPrice;
ALTER TABLE `commande_produits` ALTER COLUMN `unitPrice` DROP DEFAULT;
