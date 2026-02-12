-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'OWNER';

-- Update existing room creators to OWNER role
UPDATE "RoomUser" ru
SET role = 'OWNER'
FROM "Room" r
WHERE ru."roomId" = r.id
  AND ru."userId" = r."adminId"
  AND ru.role = 'ADMIN';
