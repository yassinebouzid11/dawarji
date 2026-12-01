-- Preserve commandes and payment history when a client is deleted.
ALTER TABLE `commandes` DROP FOREIGN KEY `commandes_clientId_fkey`;
ALTER TABLE `payments` DROP FOREIGN KEY `payments_clientId_fkey`;

ALTER TABLE `commandes`
  MODIFY `clientId` INTEGER NULL;

ALTER TABLE `payments`
  MODIFY `clientId` INTEGER NULL;

ALTER TABLE `commandes`
  ADD CONSTRAINT `commandes_clientId_fkey`
  FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `payments`
  ADD CONSTRAINT `payments_clientId_fkey`
  FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
