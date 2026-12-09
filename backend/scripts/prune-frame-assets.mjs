import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

/**
 * Frame sequences are the content of one transition clip, not media-library
 * assets. Older splits registered a MediaAsset row per frame, which buries the
 * picker; this removes those rows. Clips keep working: their manifests hold the
 * frame URLs and the frames themselves stay in the store, so nothing 404s.
 *
 *   npm run media:prune-frames             # report only
 *   npm run media:prune-frames -- --apply  # delete the rows
 */
const apply = process.argv.includes('--apply')
const db = new PrismaClient()

const rows = await db.mediaAsset.findMany({ select: { key: true } })
const frames = rows.filter((asset) => /-frames-\d{3}/.test(asset.key))

console.log(`${frames.length} frame assets of ${rows.length} media assets`)
if (frames.length > 0) {
  if (apply) {
    const result = await db.mediaAsset.deleteMany({
      where: { key: { in: frames.map((asset) => asset.key) } },
    })
    console.log(`deleted ${result.count} rows — the clips still hold their frame URLs`)
  } else {
    console.log('dry run — pass --apply to delete these rows')
  }
}

await db.$disconnect()
