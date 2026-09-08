-- Keep the client name available after the client relation is set to NULL.
ALTER TABLE `commandes`
  ADD COLUMN `clientName` VARCHAR(191) NULL;

UPDATE `commandes` c
JOIN `clients` cl ON cl.`id` = c.`clientId`
SET c.`clientName` = cl.`name`
WHERE c.`clientId` IS NOT NULL;
