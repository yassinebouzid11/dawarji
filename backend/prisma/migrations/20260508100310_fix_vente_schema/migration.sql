/*
  Warnings:

  - You are about to drop the column `amount` on the `ventes` table. All the data in the column will be lost.
  - You are about to drop the column `commandeId` on the `ventes` table. All the data in the column will be lost.
  - Added the required column `clientName` to the `ventes` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `ventes` DROP FOREIGN KEY `ventes_commandeId_fkey`;

-- AlterTable
ALTER TABLE `ventes` DROP COLUMN `amount`,
    DROP COLUMN `commandeId`,
    ADD COLUMN `clientAddress` VARCHAR(191) NULL,
    ADD COLUMN `clientName` VARCHAR(191) NOT NULL,
    ADD COLUMN `totalPrice` DOUBLE NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `vente_produits` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `venteId` INTEGER NOT NULL,
    `produitId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unitPrice` DOUBLE NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vente_produits` ADD CONSTRAINT `vente_produits_venteId_fkey` FOREIGN KEY (`venteId`) REFERENCES `ventes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vente_produits` ADD CONSTRAINT `vente_produits_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `stocks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
