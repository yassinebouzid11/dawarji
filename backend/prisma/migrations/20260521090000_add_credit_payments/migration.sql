-- Commande gets payment fields
ALTER TABLE `commandes`
  ADD COLUMN `paymentMode` VARCHAR(191) NOT NULL DEFAULT 'cash',
  ADD COLUMN `amountPaid`  DOUBLE       NOT NULL DEFAULT 0,
  ADD COLUMN `paidAt`      DATETIME(3)  NULL;

-- Backfill: existing commandes are treated as cash + fully paid so they don't
-- show up as outstanding credit. (Fresh DB after rebuild — likely a no-op.)
UPDATE `commandes`
SET `amountPaid` = COALESCE(`totalPrice`, 0),
    `paidAt`     = `updatedAt`
WHERE `paymentMode` = 'cash';

-- Payment history table
CREATE TABLE `payments` (
  `id`         INTEGER      NOT NULL AUTO_INCREMENT,
  `commandeId` INTEGER      NOT NULL,
  `clientId`   INTEGER      NOT NULL,
  `companyId`  INTEGER      NOT NULL,
  `userId`     INTEGER      NOT NULL,
  `amount`     DOUBLE       NOT NULL,
  `date`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `notes`      VARCHAR(191) NULL,
  `createdAt`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `payments_companyId_clientId_date_idx`(`companyId`, `clientId`, `date`),
  INDEX `payments_commandeId_idx`(`commandeId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `payments` ADD CONSTRAINT `payments_commandeId_fkey`
  FOREIGN KEY (`commandeId`) REFERENCES `commandes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payments` ADD CONSTRAINT `payments_clientId_fkey`
  FOREIGN KEY (`clientId`)   REFERENCES `clients`(`id`)   ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payments` ADD CONSTRAINT `payments_companyId_fkey`
  FOREIGN KEY (`companyId`)  REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payments` ADD CONSTRAINT `payments_userId_fkey`
  FOREIGN KEY (`userId`)     REFERENCES `users`(`id`)     ON DELETE RESTRICT ON UPDATE CASCADE;
