-- Rooms become first-class rows so they can be listed, edited and linked.
CREATE TABLE "Room" (
  "id" TEXT NOT NULL,
  "unitId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "shortLabel" TEXT NOT NULL,
  "sceneIds" JSONB NOT NULL,
  "planX" DOUBLE PRECISION NOT NULL,
  "planY" DOUBLE PRECISION NOT NULL,
  "planLabel" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "published" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Room_unitId_sortOrder_idx" ON "Room"("unitId", "sortOrder");

ALTER TABLE "Room" ADD CONSTRAINT "Room_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill every room that already exists inside Unit.rooms. Ids stay readable
-- and are namespaced by unit because the same slug (living) exists in many units.
INSERT INTO "Room" ("id", "unitId", "label", "shortLabel", "sceneIds", "planX", "planY", "planLabel", "sortOrder", "updatedAt")
SELECT
  u."id" || '--' || COALESCE(NULLIF(room->>'id', ''), 'room-' || position::text),
  u."id",
  COALESCE(NULLIF(room->>'label', ''), 'Room ' || position::text),
  COALESCE(NULLIF(room->>'shortLabel', ''), COALESCE(NULLIF(room->>'label', ''), 'Room ' || position::text)),
  COALESCE(room->'sceneIds', '[]'::jsonb),
  COALESCE((room->'planHotspot'->>'x')::double precision, 0.5),
  COALESCE((room->'planHotspot'->>'y')::double precision, 0.5),
  COALESCE(room->'planHotspot'->>'label', COALESCE(NULLIF(room->>'label', ''), 'Room')),
  position - 1,
  CURRENT_TIMESTAMP
FROM "Unit" u
CROSS JOIN LATERAL jsonb_array_elements(
  CASE WHEN jsonb_typeof(u."rooms") = 'array' THEN u."rooms" ELSE '[]'::jsonb END
) WITH ORDINALITY AS t(room, position)
WHERE jsonb_typeof(u."rooms") = 'array';

ALTER TABLE "Unit" DROP COLUMN "rooms";
