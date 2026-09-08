-- Preserve commandes when a client deletion is attempted.
ALTER TABLE `commandes` DROP FOREIGN KEY `commandes_clientId_fkey`;

ALTER TABLE `commandes`
  ADD CONSTRAINT `commandes_clientId_fkey`
  FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
