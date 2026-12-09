import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ffmpegPath from 'ffmpeg-static'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// The original 1.4 GB `Assets/` folder stays at the repository root, outside frontend/.
const repoRoot = path.resolve(root, '..')
const out = path.join(root, 'public', 'media')
const force = process.argv.includes('--force')
const videosOnly = process.argv.includes('--videos-only')
const framesOnly = process.argv.includes('--frames-only')

const files = {
  masterplan: 'Assets/Exterior Views/Master Plan View.jpg',
  masterplanVideo: 'Assets/Exterior Views/Master Plan View Video.mp4',
  tower: 'Assets/Exterior Views/Tower View.jpg',
  pool: 'Assets/Exterior Views/Pool Amenity 360 View.jpg',
  promenade: 'Assets/Exterior Views/Promenade View 360.jpg',
  plan: 'Assets/Interior Virtual Tour/2BHK Unit Plan for Hotspots/2 BR Type 1A.png',
  interior: Array.from({ length: 13 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0')
    return `Assets/Interior Virtual Tour/2BHK Virtual Tour Renders/2BHK_${n}.jpg`
  }),
  videos: [
    ['master-to-tower', 'Assets/Exterior Views/Transition Videos/Master Plan to Tower View.mp4'],
    ['tower-to-pool', 'Assets/Exterior Views/Transition Videos/Tower View to Pool Amenity View.mp4'],
    ['master-to-promenade', 'Assets/Exterior Views/Transition Videos/Master Plan to Promenade View.mp4'],
  ],
}

const outputs = [
  { dir: 'masterplan', src: files.masterplan, variants: [3840, 1920], quality: 82 },
  { dir: 'towers', src: files.tower, variants: [3840, 1920], quality: 82 },
  { dir: 'panoramas', src: files.pool, variants: [4096, 2048], quality: 78, name: 'pool' },
  { dir: 'panoramas', src: files.promenade, variants: [4096, 2048], quality: 78, name: 'promenade' },
  { dir: 'floorplans', src: files.plan, variants: [2048, 1024], quality: 84, name: '2bhk-type-1a' },
  ...files.interior.map((src, i) => ({
    dir: 'panoramas',
    src,
    variants: [4096, 1024],
    quality: 78,
    name: `2bhk-${String(i + 1).padStart(2, '0')}`,
  })),
]

function ensure(dir) {
  fs.mkdirSync(path.join(out, dir), { recursive: true })
}

function formatMB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

async function buildImage(job) {
  ensure(job.dir)
  const base =
    job.name ??
    path
      .basename(job.src)
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .toLowerCase()
  for (const width of job.variants) {
    const target = path.join(out, job.dir, `${base}-${width}.webp`)
    if (
      !force &&
      fs.existsSync(target) &&
      fs.statSync(target).mtimeMs > fs.statSync(path.join(repoRoot, job.src)).mtimeMs
    ) {
      console.log(`skip ${path.relative(root, target)}`)
      continue
    }
    await sharp(path.join(repoRoot, job.src))
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: job.quality, effort: 5 })
      .toFile(target)
    console.log(`image ${path.relative(root, target)} ${formatMB(fs.statSync(target).size)}`)
  }
}

async function buildCards() {
  ensure('cards')
  const cards = [
    ['pool-card', files.pool],
    ['promenade-card', files.promenade],
    ['masterplan-card', files.masterplan],
    ['tower-card', files.tower],
  ]
  for (const [name, src] of cards) {
    const target = path.join(out, 'cards', `${name}-960.webp`)
    if (!force && fs.existsSync(target)) continue
    await sharp(path.join(repoRoot, src))
      .rotate()
      .resize({ width: 960, height: 640, fit: 'cover', position: 'centre' })
      .webp({ quality: 80, effort: 5 })
      .toFile(target)
    console.log(`card ${path.relative(root, target)} ${formatMB(fs.statSync(target).size)}`)
  }
}

function runFfmpeg(args) {
  execFileSync(ffmpegPath, args, { stdio: 'inherit' })
}

function buildMasterplanVideo() {
  ensure('masterplan')
  const source = path.join(repoRoot, files.masterplanVideo)
  const outputs = [
    ['masterplan-loop-1080.mp4', ['-c', 'copy']],
    [
      'masterplan-loop-720.mp4',
      ['-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p'],
    ],
  ]
  for (const [name, encode] of outputs) {
    const target = path.join(out, 'masterplan', name)
    if (!force && fs.existsSync(target) && fs.statSync(target).mtimeMs > fs.statSync(source).mtimeMs) {
      console.log(`skip ${path.relative(root, target)}`)
      continue
    }
    console.log(`master plan video ${name} …`)
    runFfmpeg(['-y', '-i', source, ...encode, '-movflags', '+faststart', '-an', target])
    console.log(`video ${path.relative(root, target)} ${formatMB(fs.statSync(target).size)}`)
  }
}

async function buildVideo(name, src) {
  ensure('transitions')
  ensure('posters')
  const source = path.join(repoRoot, src)
  const variants = [
    ['1080', 1920],
    ['720', 1280],
  ]
  for (const [label, width] of variants) {
    const target = path.join(out, 'transitions', `${name}-${label}.mp4`)
    if (!force && fs.existsSync(target) && fs.statSync(target).mtimeMs > fs.statSync(source).mtimeMs) {
      console.log(`skip ${path.relative(root, target)}`)
      continue
    }
    console.log(`video ${name} ${label}p …`)
    runFfmpeg([
      '-y',
      '-i',
      source,
      '-vf',
      `scale=${width}:-2`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '24',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      target,
    ])
    console.log(`video ${path.relative(root, target)} ${formatMB(fs.statSync(target).size)}`)
  }

  const poster = path.join(out, 'posters', `${name}.webp`)
  if (force || !fs.existsSync(poster)) {
    const tmp = path.join(out, 'posters', `${name}.jpg`)
    // The poster is only on screen while the clip buffers, so keep it small
    // enough to paint at once on a slow link.
    runFfmpeg(['-y', '-ss', '0.05', '-i', source, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', tmp])
    await sharp(tmp).webp({ quality: 72 }).toFile(poster)
    fs.rmSync(tmp, { force: true })
    console.log(`poster ${path.relative(root, poster)} ${formatMB(fs.statSync(poster).size)}`)
  }
}

async function buildReverseVideo(name) {
  for (const label of ['1080', '720']) {
    const source = path.join(out, 'transitions', `${name}-${label}.mp4`)
    const target = path.join(out, 'transitions', `${name}-reverse-${label}.mp4`)
    if (!force && fs.existsSync(target) && fs.statSync(target).mtimeMs > fs.statSync(source).mtimeMs) {
      console.log(`skip ${path.relative(root, target)}`)
      continue
    }
    console.log(`reverse video ${name} ${label}p …`)
    runFfmpeg([
      '-y',
      '-i',
      source,
      '-vf',
      'reverse',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '24',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      target,
    ])
    console.log(`video ${path.relative(root, target)} ${formatMB(fs.statSync(target).size)}`)
  }

  const poster = path.join(out, 'posters', `${name}-reverse.webp`)
  if (force || !fs.existsSync(poster)) {
    const tmp = path.join(out, 'posters', `${name}-reverse.jpg`)
    runFfmpeg([
      '-y',
      '-ss',
      '0.05',
      '-i',
      path.join(out, 'transitions', `${name}-reverse-1080.mp4`),
      '-frames:v',
      '1',
      '-vf',
      'scale=1280:-2',
      '-q:v',
      '3',
      tmp,
    ])
    await sharp(tmp).webp({ quality: 72 }).toFile(poster)
    fs.rmSync(tmp, { force: true })
    console.log(`poster ${path.relative(root, poster)} ${formatMB(fs.statSync(poster).size)}`)
  }
}

// A transition is played as a pre-decoded frame sequence, the way the brand
// site does it: the browser swaps bitmaps on a canvas instead of seeking a
// video, so the move starts instantly and never stalls mid-clip. Reverse
// journeys replay the forward frames backwards — no second sequence on disk.
//
// The source clips are ~5 s. Sampling fewer frames and playing them back at a
// higher rate finishes the move in ~2.5 s, like the brand site, while keeping
// one frame per display tick instead of two cheap redraws of the same bitmap.
// Sampling and playback are separate numbers: the manifest stores the playback
// rate, so `count / fps` is the real duration of the move. The CMS splitter
// (src/admin/frameSplit.ts) splits uploaded clips with the same two numbers.
const FRAME_SAMPLE_FPS = 15
const FRAME_PLAYBACK_FPS = 30
const FRAME_WIDTH = 1280
const FRAME_QUALITY = 65

async function buildFrames(name) {
  const source = path.join(out, 'transitions', `${name}-1080.mp4`)
  const dir = path.join(out, 'transitions', `${name}-frames`)
  const manifestPath = path.join(dir, 'manifest.json')
  if (!fs.existsSync(source)) return
  if (
    !force &&
    fs.existsSync(manifestPath) &&
    fs.statSync(manifestPath).mtimeMs > fs.statSync(source).mtimeMs
  ) {
    console.log(`skip ${path.relative(root, manifestPath)}`)
    return
  }

  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  console.log(`frames ${name} …`)
  runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    source,
    '-vf',
    `fps=${FRAME_SAMPLE_FPS},scale=${FRAME_WIDTH}:-2:flags=lanczos`,
    '-c:v',
    'libwebp',
    '-quality',
    String(FRAME_QUALITY),
    '-compression_level',
    '5',
    path.join(dir, '%03d.webp'),
  ])

  const frames = fs.readdirSync(dir).filter((file) => file.endsWith('.webp')).sort()
  if (frames.length === 0) throw new Error(`no frames written for ${name}`)
  const { width, height } = await sharp(path.join(dir, frames[0])).metadata()
  fs.writeFileSync(
    manifestPath,
    `${JSON.stringify(
      { version: 1, width, height, fps: FRAME_PLAYBACK_FPS, count: frames.length },
      null,
      2,
    )}\n`,
  )
  const bytes = frames.reduce((sum, file) => sum + fs.statSync(path.join(dir, file)).size, 0)
  console.log(
    `frames ${path.relative(root, dir)} ${frames.length} @ ${width}x${height} ${formatMB(bytes)}`,
  )
}

if (!ffmpegPath) throw new Error('ffmpeg-static did not provide a binary')

console.log('Building web media from supplied assets…')
if (framesOnly) {
  for (const [name] of files.videos) await buildFrames(name)
  console.log('Media build complete.')
} else {
  if (!videosOnly) {
    for (const job of outputs) await buildImage(job)
    await buildCards()
    buildMasterplanVideo()
  }
  for (const [name, src] of files.videos) await buildVideo(name, src)
  // Every forward clip gets its return journey: the reverse render is what plays
  // when a visitor walks back out of an amenity or a tower.
  for (const [name] of files.videos) await buildReverseVideo(name)
  for (const [name] of files.videos) await buildFrames(name)
  console.log('Media build complete.')
}
