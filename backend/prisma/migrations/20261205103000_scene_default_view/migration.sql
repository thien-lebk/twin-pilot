-- Default camera for a 360° scene: yaw/pitch in degrees, zoom as a PSP percentage.
ALTER TABLE "Scene" ADD COLUMN "defaultYaw" DOUBLE PRECISION;
ALTER TABLE "Scene" ADD COLUMN "defaultPitch" DOUBLE PRECISION;
ALTER TABLE "Scene" ADD COLUMN "defaultZoom" DOUBLE PRECISION;
