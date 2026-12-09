import 'dotenv/config'
import { PrismaClient, type Prisma } from '@prisma/client'
import { project, viewFilters } from '../../frontend/src/data/project'
import { towers } from '../../frontend/src/data/towers'
import { unit2br } from '../../frontend/src/data/unit'
import { allScenes, amenities } from '../../frontend/src/data/scenes'
import { makersDistrict, uae } from '../../frontend/src/features/discovery/discoveryData'

const prisma = new PrismaClient()

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

async function main() {
  await prisma.$transaction([
    prisma.enquiry.deleteMany(),
    prisma.unitStatusHistory.deleteMany(),
    prisma.floorPlan.deleteMany(),
    prisma.unit.deleteMany(),
    prisma.unitType.deleteMany(),
    prisma.transitionClip.deleteMany(),
    prisma.viewFilter.deleteMany(),
    prisma.siteSettings.deleteMany(),
    prisma.amenity.deleteMany(),
    prisma.masterplan.deleteMany(),
    prisma.tower.deleteMany(),
    prisma.project.deleteMany(),
    prisma.country.deleteMany(),
    prisma.scene.deleteMany(),
  ])

  await prisma.country.create({
    data: {
      id: 'uae',
      slug: 'uae',
      name: 'United Arab Emirates',
      isoCode: 'AE',
      latitude: uae.coordinates[0],
      longitude: uae.coordinates[1],
      zoom: 5.6,
      sortOrder: 0,
    },
  })

  await prisma.project.create({
    data: {
      id: project.id,
      slug: 'makers-district',
      name: project.name,
      location: project.location,
      city: project.city,
      district: project.district,
      country: 'United Arab Emirates',
      countryId: 'uae',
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
      defaultYaw: scene.defaultView?.yaw ?? null,
      defaultPitch: scene.defaultView?.pitch ?? null,
      defaultZoom: scene.defaultView?.zoom ?? null,
    })),
  })

  await prisma.amenity.createMany({
    data: amenities.map((amenity, index) => ({
      id: amenity.id,
      projectId: project.id,
      name: amenity.name,
      category: amenity.category,
      group: amenity.group ?? null,
      hotspot: amenity.hotspot ?? undefined,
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
        floors: tower.floors,
        handover: tower.handover,
        views: [...tower.views],
        description: tower.description,
        sortOrder: index,
      },
    })

    await prisma.tower.update({
      where: { id: tower.id },
      data: {
        overlay: tower.overlay ? json(tower.overlay) : undefined,
        websiteUrl: tower.websiteUrl ?? null,
        availableUnits: tower.availableUnits,
      },
    })
  }

  await prisma.unitType.create({
    data: {
      id: 'unit-type-2br-1a',
      code: '2BR-1A',
      name: unit2br.type,
      bedrooms: unit2br.bedrooms,
      bathrooms: unit2br.bathrooms,
      area: unit2br.areas.total,
      planImage: unit2br.planImage,
      planAspect: unit2br.planAspect,
      firstSceneId: unit2br.firstSceneId,
    },
  })

  await prisma.unitType.update({
    where: { id: 'unit-type-2br-1a' },
    data: { projectId: project.id },
  })

  await prisma.unitType.update({
    where: { id: 'unit-type-2br-1a' },
    data: {
      rooms: json(unit2br.rooms),
      scenes: [...unit2br.scenes],
    },
  })

  await prisma.floorPlan.create({
    data: {
      id: 'floor-plan-2br-1a',
      unitTypeId: 'unit-type-2br-1a',
      name: unit2br.type,
      image: unit2br.planImage,
      aspect: unit2br.planAspect,
      rooms: {},
    },
  })

  await prisma.floorPlan.update({
    where: { id: 'floor-plan-2br-1a' },
    data: { rooms: json(unit2br.rooms) },
  })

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
      planImage: unit2br.planImage,
      planAspect: unit2br.planAspect,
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

  await prisma.unit.update({
    where: { id: unit2br.id },
    data: {
      unitTypeId: 'unit-type-2br-1a',
      views: [...unit2br.views],
      scenes: [...unit2br.scenes],
    },
  })

  // Rooms are their own records; ids are namespaced by unit like the CMS does.
  await prisma.room.createMany({
    data: unit2br.rooms.map((room, index) => ({
      id: `${unit2br.id}--${room.id}`,
      unitId: unit2br.id,
      label: room.label,
      shortLabel: room.shortLabel,
      sceneIds: json(room.sceneIds),
      planX: room.planHotspot.x,
      planY: room.planHotspot.y,
      planLabel: room.planHotspot.label,
      sortOrder: index,
    })),
  })

  await prisma.viewFilter.createMany({
    data: viewFilters.map((filter, index) => ({
      id: filter.id,
      label: filter.label,
      sortOrder: index,
    })),
  })

  await prisma.transitionClip.createMany({
    data: [
      {
        id: 'master-to-tower',
        projectId: project.id,
        fromView: 'masterplan',
        toView: 'tower',
        videoBase: '/media/transitions/master-to-tower',
        poster: '/media/posters/master-to-tower.webp',
        label: 'Entering tower',
        caption: 'Master plan to tower view',
        sortOrder: 0,
      },
      {
        id: 'master-to-tower-reverse',
        projectId: project.id,
        fromView: 'tower',
        toView: 'masterplan',
        videoBase: '/media/transitions/master-to-tower-reverse',
        poster: '/media/posters/master-to-tower-reverse.webp',
        label: 'Back to the master plan',
        caption: 'Tower view to master plan',
        sortOrder: 1,
      },
      {
        id: 'tower-to-pool',
        projectId: project.id,
        towerId: 'sunstone',
        amenityId: 'pool',
        fromView: 'tower',
        toView: 'amenity',
        videoBase: '/media/transitions/tower-to-pool',
        poster: '/media/posters/tower-to-pool.webp',
        label: 'Pool deck',
        caption: 'Tower view to pool amenity',
        sortOrder: 2,
      },
      {
        id: 'tower-to-pool-reverse',
        projectId: project.id,
        towerId: 'sunstone',
        amenityId: 'pool',
        fromView: 'amenity',
        toView: 'tower',
        videoBase: '/media/transitions/tower-to-pool-reverse',
        poster: '/media/posters/tower-to-pool-reverse.webp',
        label: 'Back to the tower',
        caption: 'Pool amenity to tower view',
        sortOrder: 3,
      },
      {
        id: 'master-to-promenade',
        projectId: project.id,
        amenityId: 'promenade',
        fromView: 'masterplan',
        toView: 'amenity',
        videoBase: '/media/transitions/master-to-promenade',
        poster: '/media/posters/master-to-promenade.webp',
        label: 'Walking the promenade',
        caption: 'Master plan to waterfront promenade',
        sortOrder: 4,
      },
      {
        id: 'master-to-promenade-reverse',
        projectId: project.id,
        fromView: 'amenity',
        toView: 'masterplan',
        videoBase: '/media/transitions/master-to-promenade-reverse',
        poster: '/media/posters/master-to-promenade-reverse.webp',
        label: 'Walking back to the master plan',
        caption: 'Promenade to master plan view',
        sortOrder: 5,
      },
    ],
  })

  await prisma.siteSettings.create({
    data: {
      id: 'default',
      defaultLanguage: 'en',
      defaultProjectSlug: 'makers-district',
      discovery: json({
        uae: { name: 'United Arab Emirates', countryCode: 'AE', center: [54.0, 23.9] },
        project: { latitude: 24.50458480971878, longitude: 54.41129199179293 },
        initialView: { center: [54.0, 23.9], zoom: 3.1, pitch: 0, bearing: 0 },
      }),
      enquiryConsent: 'I agree to be contacted about this project.',
    },
  })

  await prisma.siteSettings.update({
    where: { id: 'default' },
    data: { languages: ['en', 'ar'] },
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
