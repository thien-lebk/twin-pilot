-- An amenity can belong to one tower; empty means it is available to every
-- tower of the project.
ALTER TABLE "Amenity" ADD COLUMN "towerId" TEXT;

CREATE INDEX "Amenity_towerId_idx" ON "Amenity"("towerId");

ALTER TABLE "Amenity" ADD CONSTRAINT "Amenity_towerId_fkey" FOREIGN KEY ("towerId") REFERENCES "Tower"("id") ON DELETE SET NULL ON UPDATE CASCADE;
