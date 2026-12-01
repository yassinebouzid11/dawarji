-- CreateTable
CREATE TABLE `notifications` (
    `id`        INTEGER      NOT NULL AUTO_INCREMENT,
    `userId`    INTEGER      NOT NULL,
    `companyId` INTEGER      NULL,
    `type`      VARCHAR(191) NOT NULL,
    `title`     VARCHAR(191) NOT NULL,
    `body`      VARCHAR(191) NULL,
    `entity`    VARCHAR(191) NULL,
    `entityId`  VARCHAR(191) NULL,
    `read`      BOOLEAN      NOT NULL DEFAULT false,
    `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_userId_read_createdAt_idx`(`userId`, `read`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
