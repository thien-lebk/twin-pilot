-- Scope a transition clip to one tower, so an entry film authored for a building
-- never plays when another building is selected. NULL means the clip covers every tower.
ALTER TABLE "TransitionClip" ADD COLUMN "towerId" TEXT;
CREATE INDEX "TransitionClip_towerId_idx" ON "TransitionClip"("towerId");
ALTER TABLE "TransitionClip"
  ADD CONSTRAINT "TransitionClip_towerId_fkey"
  FOREIGN KEY ("towerId") REFERENCES "Tower"("id") ON DELETE SET NULL ON UPDATE CASCADE;
