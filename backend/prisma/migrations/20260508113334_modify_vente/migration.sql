/*
  Warnings:

  - You are about to drop the column `transporteurId` on the `ventes` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `ventes` DROP FOREIGN KEY `ventes_transporteurId_fkey`;

-- AlterTable
ALTER TABLE `ventes` DROP COLUMN `transporteurId`,
    ADD COLUMN `userId` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `ventes` ADD CONSTRAINT `ventes_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
