/*
  Warnings:

  - You are about to drop the column `category` on the `depenses` table. All the data in the column will be lost.
  - You are about to drop the column `commandeId` on the `depenses` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `depenses` DROP FOREIGN KEY `depenses_commandeId_fkey`;

-- AlterTable
ALTER TABLE `depenses` DROP COLUMN `category`,
    DROP COLUMN `commandeId`,
    ADD COLUMN `localisation` VARCHAR(191) NULL;
