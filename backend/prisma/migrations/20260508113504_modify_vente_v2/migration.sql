/*
  Warnings:

  - Made the column `userId` on table `ventes` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE `ventes` DROP FOREIGN KEY `ventes_userId_fkey`;

-- AlterTable
ALTER TABLE `ventes` MODIFY `userId` INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE `ventes` ADD CONSTRAINT `ventes_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
