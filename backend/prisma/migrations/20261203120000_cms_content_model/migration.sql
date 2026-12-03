-- AlterTable
ALTER TABLE "Amenity" ADD COLUMN     "seo" JSONB,
ADD COLUMN     "translations" JSONB;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "seo" JSONB,
ADD COLUMN     "translations" JSONB;

-- AlterTable
ALTER TABLE "Scene" ADD COLUMN     "seo" JSONB,
ADD COLUMN     "translations" JSONB;

-- AlterTable
ALTER TABLE "Tower" ADD COLUMN     "seo" JSONB,
ADD COLUMN     "translations" JSONB;

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "seo" JSONB,
ADD COLUMN     "translations" JSONB,
ADD COLUMN     "unitTypeId" TEXT;

-- CreateTable
CREATE TABLE "UnitType" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "projectId" TEXT,
    "bedrooms" INTEGER NOT NULL,
    "bathrooms" INTEGER NOT NULL,
    "area" DOUBLE PRECISION NOT NULL,
    "planImage" TEXT NOT NULL,
    "planAspect" DOUBLE PRECISION NOT NULL,
    "rooms" JSONB NOT NULL,
    "scenes" TEXT[],
    "firstSceneId" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FloorPlan" (
    "id" TEXT NOT NULL,
    "unitTypeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" TEXT,
    "image" TEXT NOT NULL,
    "aspect" DOUBLE PRECISION NOT NULL,
    "rooms" JSONB,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FloorPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransitionClip" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "fromView" TEXT NOT NULL,
    "toView" TEXT NOT NULL,
    "videoBase" TEXT NOT NULL,
    "poster" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransitionClip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ViewFilter" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ViewFilter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "languages" TEXT[],
    "defaultLanguage" TEXT NOT NULL DEFAULT 'en',
    "defaultProjectSlug" TEXT,
    "discovery" JSONB,
    "enquiryConsent" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UnitType_code_key" ON "UnitType"("code");

-- CreateIndex
CREATE INDEX "FloorPlan_unitTypeId_idx" ON "FloorPlan"("unitTypeId");

-- AddForeignKey
ALTER TABLE "Unit" ADD CONSTRAINT "Unit_unitTypeId_fkey" FOREIGN KEY ("unitTypeId") REFERENCES "UnitType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FloorPlan" ADD CONSTRAINT "FloorPlan_unitTypeId_fkey" FOREIGN KEY ("unitTypeId") REFERENCES "UnitType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

