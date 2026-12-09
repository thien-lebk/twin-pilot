-- A clip split into a frame sequence carries its own manifest (frame URLs, size,
-- fps). Generated sequences keep using the `<base>-frames/` folder convention, so
-- this stays null for them.
ALTER TABLE "TransitionClip" ADD COLUMN "framesManifest" JSONB;
