-- Link a transition clip to the exterior amenity it enters or leaves.
ALTER TABLE "TransitionClip" ADD COLUMN "amenityId" TEXT;
CREATE INDEX "TransitionClip_amenityId_idx" ON "TransitionClip"("amenityId");
ALTER TABLE "TransitionClip"
  ADD CONSTRAINT "TransitionClip_amenityId_fkey"
  FOREIGN KEY ("amenityId") REFERENCES "Amenity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
