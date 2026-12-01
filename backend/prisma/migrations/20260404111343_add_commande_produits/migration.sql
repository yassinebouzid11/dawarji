/*
  Warnings:

  - You are about to drop the column `totalAmount` on the `commandes` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `commandes` CHANGE COLUMN `totalAmount` `totalPrice` DOUBLE NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `commande_produits` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `commandeId` INTEGER NOT NULL,
    `produitId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `commande_produits` ADD CONSTRAINT `commande_produits_commandeId_fkey` FOREIGN KEY (`commandeId`) REFERENCES `commandes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `commande_produits` ADD CONSTRAINT `commande_produits_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `stocks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
