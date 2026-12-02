import 'dotenv/config'
import { PrismaClient, type Prisma } from '@prisma/client'
import { project } from '../../src/data/project'
import { towers } from '../../src/data/towers'
import { unit2br } from '../../src/data/unit'
import { allScenes, amenities } from '../../src/data/scenes'
import { makersDistrict } from '../../src/features/discovery/discoveryData'

const prisma = new PrismaClient()

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

async function main() {
  await prisma.$transaction([
    prisma.enquiry.deleteMany(),
    prisma.unitStatusHistory.deleteMany(),
    prisma.unit.deleteMany(),
    prisma.amenity.deleteMany(),
    prisma.masterplan.deleteMany(),
    prisma.tower.deleteMany(),
    prisma.project.deleteMany(),
    prisma.scene.deleteMany(),
  ])

  await prisma.project.create({
    data: {
      id: project.id,
      slug: 'makers-district',
      name: project.name,
      location: project.location,
      city: project.city,
      district: project.district,
      country: 'United Arab Emirates',
      longitude: makersDistrict.coordinates[0],
      latitude: makersDistrict.coordinates[1],
      handover: project.handover,
      totalTowers: project.towers,
      availableUnits: project.availableUnits,
      heroImage: '/media/masterplan/master-plan-view-1920.webp',
    },
  })

  await prisma.masterplan.create({
    data: {
      id: 'makers-district-masterplan',
      projectId: project.id,
      image: '/media/masterplan/master-plan-view-1920.webp',
      video: '/media/masterplan/masterplan-loop-1080.mp4',
      poster: '/media/masterplan/master-plan-view-1920.webp',
    },
  })

  await prisma.scene.createMany({
    data: allScenes.map((scene) => ({
      id: scene.id,
      kind: scene.kind,
      src: scene.src,
      preview: scene.preview,
      title: scene.title,
      roomId: scene.roomId ?? null,
      caption: scene.caption,
      hotspots: json(scene.hotspots),
    })),
  })

  await prisma.amenity.createMany({
    data: amenities.map((amenity, index) => ({
      id: amenity.id,
      projectId: project.id,
      name: amenity.name,
      category: amenity.category,
      sceneId: amenity.sceneId,
      thumbnail: amenity.thumbnail,
      description: amenity.description,
      sortOrder: index,
    })),
  })

  for (const [index, tower] of towers.entries()) {
    await prisma.tower.create({
      data: {
        id: tower.id,
        slug: tower.id,
        projectId: project.id,
        name: tower.name,
        code: tower.code,
        heroImage: tower.heroImage,
        hotspot: json(tower.hotspot),
        overlay: tower.overlay ? json(tower.overlay) : undefined,
        websiteUrl: tower.websiteUrl ?? null,
        floors: tower.floors,
        availableUnits: tower.availableUnits,
        handover: tower.handover,
        views: [...tower.views],
        description: tower.description,
        sortOrder: index,
      },
    })
  }

  await prisma.unit.create({
    data: {
      id: unit2br.id,
      towerId: unit2br.towerId,
      code: unit2br.code,
      type: unit2br.type,
      floor: unit2br.floor,
      bedrooms: unit2br.bedrooms,
      bathrooms: unit2br.bathrooms,
      parking: unit2br.parking,
      saleable: unit2br.areas.saleable,
      balcony: unit2br.areas.balcony,
      totalArea: unit2br.areas.total,
      views: [...unit2br.views],
      planImage: unit2br.planImage,
      planAspect: unit2br.planAspect,
      rooms: json(unit2br.rooms),
      scenes: [...unit2br.scenes],
      firstSceneId: unit2br.firstSceneId,
      status: 'available',
      history: {
        create: {
          status: 'available',
          note: 'Seeded from the pilot data layer',
        },
      },
    },
  })

  console.log(
    `Seeded ${project.name}: ${towers.length} towers, ${allScenes.length} scenes, ${amenities.length} amenities, 1 unit.`,
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
