-- Amenities get a sub-section for the panel and a labelled point on the
-- project's aerial, so a visitor can enter a 360° from the plan itself.
ALTER TABLE "Amenity" ADD COLUMN "group" TEXT;
ALTER TABLE "Amenity" ADD COLUMN "hotspot" JSONB;
