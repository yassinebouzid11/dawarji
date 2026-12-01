/*
  Warnings:

  - The values [ADMIN] on the enum `users_role` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[email,companyId]` on the table `clients` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `companyId` to the `clients` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `commandes` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `depenses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `stocks` table without a default value. This is not possible if the table is not empty.
  - Added the required column `companyId` to the `ventes` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX `clients_email_key` ON `clients`;

-- AlterTable
ALTER TABLE `clients` ADD COLUMN `companyId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `commandes` ADD COLUMN `companyId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `depenses` ADD COLUMN `companyId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `stocks` ADD COLUMN `companyId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `companyId` INTEGER NULL,
    MODIFY `role` ENUM('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR') NOT NULL DEFAULT 'TRANSPORTEUR';

-- AlterTable
ALTER TABLE `ventes` ADD COLUMN `companyId` INTEGER NOT NULL;

-- CreateTable
CREATE TABLE `companies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `companies_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `clients_email_companyId_key` ON `clients`(`email`, `companyId`);

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clients` ADD CONSTRAINT `clients_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `commandes` ADD CONSTRAINT `commandes_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ventes` ADD CONSTRAINT `ventes_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `depenses` ADD CONSTRAINT `depenses_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stocks` ADD CONSTRAINT `stocks_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
