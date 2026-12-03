ALTER TABLE "Tower" ALTER COLUMN "views" TYPE JSONB USING to_jsonb("views");
ALTER TABLE "Unit" ALTER COLUMN "views" TYPE JSONB USING to_jsonb("views");
ALTER TABLE "Unit" ALTER COLUMN "scenes" TYPE JSONB USING to_jsonb("scenes");
ALTER TABLE "UnitType" ALTER COLUMN "scenes" TYPE JSONB USING to_jsonb("scenes");
ALTER TABLE "SiteSettings" ALTER COLUMN "languages" TYPE JSONB USING to_jsonb("languages");
