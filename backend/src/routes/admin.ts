import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, type AuthRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { expireBenefits } from '../services/matchingService.js';

const router = Router();

router.use(authenticate);
router.use(authorize('ADMIN', 'SUPER_ADMIN'));

router.get('/dashboard', async (_req, res) => {
  const [
    totalFarmers,
    activeFarmers,
    newRegistrations,
    totalBenefits,
    publishedBenefits,
    notificationsSent,
    farmersByDistrict,
    farmersByCrop,
  ] = await Promise.all([
    prisma.farmerProfile.count(),
    prisma.farmerProfile.count({
      where: { updatedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
    }),
    prisma.farmerProfile.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
    prisma.benefit.count(),
    prisma.benefit.count({ where: { status: 'PUBLISHED' } }),
    prisma.notification.count(),
    prisma.farmerProfile.groupBy({
      by: ['districtId'],
      _count: true,
      orderBy: { _count: { districtId: 'desc' } },
      take: 10,
    }),
    prisma.farmerCrop.groupBy({
      by: ['cropId'],
      _count: true,
      orderBy: { _count: { cropId: 'desc' } },
      take: 10,
    }),
  ]);

  const districtIds = farmersByDistrict.map((d) => d.districtId);
  const districts = await prisma.district.findMany({
    where: { id: { in: districtIds } },
  });
  const districtMap = Object.fromEntries(districts.map((d) => [d.id, d.name]));

  const cropIds = farmersByCrop.map((c) => c.cropId);
  const crops = await prisma.crop.findMany({ where: { id: { in: cropIds } } });
  const cropMap = Object.fromEntries(crops.map((c) => [c.id, c.name]));

  const benefitMatches = await prisma.farmerBenefitMatch.count();
  const readNotifications = await prisma.notification.count({ where: { isRead: true } });
  const openRate = notificationsSent > 0 ? Math.round((readNotifications / notificationsSent) * 100) : 0;

  res.json({
    totalFarmers,
    activeFarmers,
    newRegistrations,
    totalBenefits,
    publishedBenefits,
    benefitMatches,
    notificationsSent,
    notificationOpenRate: openRate,
    farmersByDistrict: farmersByDistrict.map((d) => ({
      district: districtMap[d.districtId] || 'Unknown',
      count: d._count,
    })),
    farmersByCrop: farmersByCrop.map((c) => ({
      crop: cropMap[c.cropId] || 'Unknown',
      count: c._count,
    })),
  });
});

router.get('/farmers', async (req, res) => {
  const { districtId, search, page = '1' } = req.query;
  const pageNum = parseInt(page as string, 10);
  const limit = 20;

  const farmers = await prisma.farmerProfile.findMany({
    where: {
      ...(districtId ? { districtId: districtId as string } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search as string, mode: 'insensitive' } },
              { farmerId: { contains: search as string, mode: 'insensitive' } },
              { village: { contains: search as string, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      district: true,
      crops: { include: { crop: true }, where: { isPrimary: true } },
      user: { select: { mobile: true, isActive: true } },
    },
    orderBy: { createdAt: 'desc' },
    skip: (pageNum - 1) * limit,
    take: limit,
  });

  const total = await prisma.farmerProfile.count({
    where: {
      ...(districtId ? { districtId: districtId as string } : {}),
    },
  });

  res.json({ farmers, total, page: pageNum, totalPages: Math.ceil(total / limit) });
});

router.get('/audit-logs', async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    include: { user: { select: { mobile: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json(logs);
});

router.post('/expire-benefits', async (_req, res) => {
  const count = await expireBenefits();
  res.json({ expired: count });
});

const cropSchema = z.object({
  name: z.string().min(1),
  nameHi: z.string().min(1),
  category: z.string().optional(),
});

router.post('/crops', validateBody(cropSchema), async (req, res) => {
  const crop = await prisma.crop.create({ data: req.body });
  res.status(201).json(crop);
});

router.get('/crops', async (_req, res) => {
  const crops = await prisma.crop.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  res.json(crops);
});

const mitraSchema = z.object({
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  name: z.string().min(2),
  village: z.string().min(1),
  districtId: z.string().uuid().optional(),
});

router.post('/mitras', validateBody(mitraSchema), async (req: AuthRequest, res) => {
  const { mobile, name, village, districtId } = req.body;

  let user = await prisma.user.findUnique({ where: { mobile } });
  if (!user) {
    user = await prisma.user.create({
      data: { mobile, role: 'FARMER_MITRA', notificationPrefs: { create: {} } },
    });
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { role: 'FARMER_MITRA' } });
  }

  const mitra = await prisma.farmerMitra.upsert({
    where: { userId: user.id },
    create: { userId: user.id, name, village, districtId },
    update: { name, village, districtId },
  });

  res.status(201).json(mitra);
});

router.get('/mitras', async (_req, res) => {
  const mitras = await prisma.farmerMitra.findMany({
    include: { user: { select: { mobile: true, isActive: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(mitras);
});

const fpoSchema = z.object({
  name: z.string().min(2),
  nameHi: z.string().optional(),
  village: z.string().optional(),
  districtId: z.string().uuid().optional(),
  adminMobile: z.string().regex(/^[6-9]\d{9}$/),
});

router.post('/fpos', validateBody(fpoSchema), async (req, res) => {
  const { adminMobile, ...fpoData } = req.body;

  let user = await prisma.user.findUnique({ where: { mobile: adminMobile } });
  if (!user) {
    user = await prisma.user.create({
      data: { mobile: adminMobile, role: 'FPO_ADMIN', notificationPrefs: { create: {} } },
    });
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { role: 'FPO_ADMIN' } });
  }

  const fpo = await prisma.fpo.create({
    data: { ...fpoData, adminUserId: user.id },
  });

  res.status(201).json(fpo);
});

router.get('/fpos', async (_req, res) => {
  const fpos = await prisma.fpo.findMany({
    include: {
      admin: { select: { mobile: true } },
      _count: { select: { members: true, farmers: true } },
    },
  });
  res.json(fpos);
});

router.post('/notifications/broadcast', async (req: AuthRequest, res) => {
  const { title, titleHi, description, descriptionHi, category, districtId } = req.body;

  const farmers = await prisma.farmerProfile.findMany({
    where: districtId ? { districtId } : {},
    select: { userId: true },
  });

  const notifications = farmers.map((f) => ({
    userId: f.userId,
    category: category || 'IMPORTANT',
    title,
    titleHi,
    description,
    descriptionHi,
    source: 'Admin',
  }));

  await prisma.notification.createMany({ data: notifications });

  res.json({ sent: notifications.length });
});

export default router;
