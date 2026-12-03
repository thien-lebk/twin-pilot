-- Media blobs stored alongside their MediaAsset metadata.
CREATE TABLE "MediaBlob" (
    "key" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaBlob_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "MediaBlob" ADD CONSTRAINT "MediaBlob_key_fkey" FOREIGN KEY ("key") REFERENCES "MediaAsset"("key") ON DELETE CASCADE ON UPDATE CASCADE;
