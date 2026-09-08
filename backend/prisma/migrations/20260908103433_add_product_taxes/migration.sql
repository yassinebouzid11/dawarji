-- AlterTable
ALTER TABLE `commande_produits` ADD COLUMN `unitPriceTtc` DOUBLE NULL;

-- AlterTable
ALTER TABLE `vente_produits` ADD COLUMN `unitPriceTtc` DOUBLE NULL;

-- CreateTable
CREATE TABLE `produit_taxes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `produitId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `rate` DOUBLE NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `produit_taxes_produitId_idx`(`produitId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `produit_taxes` ADD CONSTRAINT `produit_taxes_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `stocks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
