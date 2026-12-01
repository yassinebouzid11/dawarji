-- CreateTable
CREATE TABLE `subscriptions` (
    `id`        INTEGER      NOT NULL AUTO_INCREMENT,
    `companyId` INTEGER      NOT NULL,
    `status`    VARCHAR(191) NOT NULL DEFAULT 'trial',
    `startedAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `endsAt`    DATETIME(3)  NOT NULL,
    `trialEnds` DATETIME(3)  NULL,
    `notes`     VARCHAR(191) NULL,
    `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3)  NOT NULL,

    UNIQUE INDEX `subscriptions_companyId_key`(`companyId`),
    INDEX `subscriptions_status_endsAt_idx`(`status`, `endsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: give every existing company a 30-day active subscription so current data stays usable.
INSERT INTO `subscriptions` (`companyId`, `status`, `startedAt`, `endsAt`, `updatedAt`)
SELECT c.`id`, 'active', NOW(3), DATE_ADD(NOW(3), INTERVAL 30 DAY), NOW(3)
FROM `companies` c
LEFT JOIN `subscriptions` s ON s.`companyId` = c.`id`
WHERE s.`id` IS NULL;
