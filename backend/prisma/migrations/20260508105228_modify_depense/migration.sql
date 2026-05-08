/*
  Warnings:

  - You are about to drop the column `transporteurId` on the `depenses` table. All the data in the column will be lost.
  - Added the required column `userId` to the `depenses` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `depenses` DROP FOREIGN KEY `depenses_transporteurId_fkey`;

-- AlterTable
ALTER TABLE `depenses` DROP COLUMN `transporteurId`,
    ADD COLUMN `userId` INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE `depenses` ADD CONSTRAINT `depenses_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
