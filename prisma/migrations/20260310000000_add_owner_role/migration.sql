-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'OWNER';

-- Migrate existing room creators from ADMIN to OWNER
-- This runs after the enum value is available
UPDATE "RoomUser" ru
SET "role" = 'OWNER'
FROM "Room" r
WHERE ru."roomId" = r."id"
  AND ru."userId" = r."adminId"
  AND ru."role" = 'ADMIN';
