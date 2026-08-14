import { Router } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, type AuthRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { generateFarmerId } from '../utils/farmerId.js';
import { calculateProfileCompletion } from '../utils/profileCompletion.js';
import { matchFarmerToBenefits } from '../services/matchingService.js';
import { createAuditLog } from '../services/auditService.js';
import { config } from '../config/index.js';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().min(2),
  mobile: z.string().regex(/^[6-9]\d{9}$/).optional(),
  whatsappNumber: z.string().regex(/^[6-9]\d{9}$/).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  dateOfBirth: z.string().optional(),
  age: z.number().int().min(1).max(120).optional(),
  districtId: z.string().uuid(),
  blockId: z.string().uuid().optional(),
  village: z.string().min(1),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  totalLandArea: z.number().positive().optional(),
  landUnit: z.enum(['ACRE', 'DECIMAL', 'HECTARE']).optional(),
  landOwnership: z.enum(['OWN', 'LEASED', 'FAMILY_LAND']).optional(),
  irrigationType: z.enum(['BOREWELL', 'CANAL', 'RAINFED', 'POND', 'OTHER']).optional(),
  farmingType: z.enum(['AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'LIVESTOCK', 'MIXED_FARMING']).optional(),
  mainCropIds: z.array(z.string().uuid()).optional(),
  secondaryCropIds: z.array(z.string().uuid()).optional(),
  cattleCount: z.number().int().min(0).optional(),
  buffaloCount: z.number().int().min(0).optional(),
  poultryCount: z.number().int().min(0).optional(),
  hasTractor: z.boolean().optional(),
  otherEquipment: z.string().optional(),
  isOrganic: z.boolean().optional(),
  fpoMember: z.boolean().optional(),
});

const updateSchema = registerSchema.partial();

router.post('/register', authenticate, validateBody(registerSchema), async (req: AuthRequest, res) => {
  const existing = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
  });

  if (existing) {
    return res.status(400).json({ error: 'Profile already exists', errorHi: 'प्रोफ़ाइल पहले से मौजूद है' });
  }

  const data = req.body;
  const district = await prisma.district.findUnique({ where: { id: data.districtId } });
  if (!district) {
    return res.status(400).json({ error: 'Invalid district' });
  }

  const farmerIdCode = await generateFarmerId(district.code);

  const cropData: Array<{ cropId: string; isPrimary: boolean }> = [];
  if (data.mainCropIds) {
    for (const id of data.mainCropIds) {
      cropData.push({ cropId: id, isPrimary: true });
    }
  }
  if (data.secondaryCropIds) {
    for (const id of data.secondaryCropIds) {
      cropData.push({ cropId: id, isPrimary: false });
    }
  }

  const profile = await prisma.farmerProfile.create({
    data: {
      userId: req.user!.userId,
      farmerId: farmerIdCode,
      fullName: data.fullName,
      whatsappNumber: data.whatsappNumber || req.user!.mobile,
      gender: data.gender,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      age: data.age,
      districtId: data.districtId,
      blockId: data.blockId,
      village: data.village,
      pincode: data.pincode,
      totalLandArea: data.totalLandArea,
      landUnit: data.landUnit || 'ACRE',
      landOwnership: data.landOwnership,
      irrigationType: data.irrigationType,
      farmingType: data.farmingType,
      cattleCount: data.cattleCount,
      buffaloCount: data.buffaloCount,
      poultryCount: data.poultryCount,
      hasTractor: data.hasTractor ?? false,
      otherEquipment: data.otherEquipment,
      isOrganic: data.isOrganic ?? false,
      fpoMember: data.fpoMember ?? false,
      crops: cropData.length > 0 ? { create: cropData } : undefined,
    },
    include: {
      crops: { include: { crop: true } },
      district: true,
      block: true,
    },
  });

  const { percentage } = calculateProfileCompletion(profile);
  await prisma.farmerProfile.update({
    where: { id: profile.id },
    data: { profileCompletion: percentage },
  });

  await matchFarmerToBenefits(profile.id);

  await createAuditLog({
    userId: req.user!.userId,
    action: 'REGISTER',
    entityType: 'FarmerProfile',
    entityId: profile.id,
    ipAddress: req.ip,
  });

  const qrData = `${config.frontendUrl}/verify/${profile.farmerId}`;
  const qrCode = await QRCode.toDataURL(qrData);

  res.status(201).json({
    ...profile,
    profileCompletion: percentage,
    qrCode,
  });
});

router.get('/profile', authenticate, async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
    include: {
      crops: { include: { crop: true } },
      district: { include: { state: true } },
      block: true,
      documents: { select: { id: true, type: true, name: true, status: true } },
    },
  });

  if (!profile) {
    return res.status(404).json({ error: 'Profile not found', errorHi: 'प्रोफ़ाइल नहीं मिली' });
  }

  const { percentage, missing } = calculateProfileCompletion(profile);

  if (percentage !== profile.profileCompletion) {
    await prisma.farmerProfile.update({
      where: { id: profile.id },
      data: { profileCompletion: percentage },
    });
  }

  res.json({ ...profile, profileCompletion: percentage, missingFields: missing });
});

router.put('/profile', authenticate, validateBody(updateSchema), async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
    include: { crops: { include: { crop: true } } },
  });

  if (!profile) {
    return res.status(404).json({ error: 'Profile not found' });
  }

  const data = req.body;
  const { mainCropIds, secondaryCropIds, ...profileData } = data;

  if (mainCropIds || secondaryCropIds) {
    await prisma.farmerCrop.deleteMany({ where: { farmerId: profile.id } });
    const cropData: Array<{ cropId: string; isPrimary: boolean }> = [];
    if (mainCropIds) {
      for (const id of mainCropIds) cropData.push({ cropId: id, isPrimary: true });
    }
    if (secondaryCropIds) {
      for (const id of secondaryCropIds) cropData.push({ cropId: id, isPrimary: false });
    }
    if (cropData.length > 0) {
      await prisma.farmerCrop.createMany({
        data: cropData.map((c) => ({ ...c, farmerId: profile.id })),
      });
    }
  }

  const updated = await prisma.farmerProfile.update({
    where: { id: profile.id },
    data: {
      ...profileData,
      dateOfBirth: profileData.dateOfBirth ? new Date(profileData.dateOfBirth) : undefined,
    },
    include: {
      crops: { include: { crop: true } },
      district: true,
      block: true,
    },
  });

  const { percentage, missing } = calculateProfileCompletion(updated);
  await prisma.farmerProfile.update({
    where: { id: profile.id },
    data: { profileCompletion: percentage },
  });

  await matchFarmerToBenefits(profile.id);

  await createAuditLog({
    userId: req.user!.userId,
    action: 'UPDATE_PROFILE',
    entityType: 'FarmerProfile',
    entityId: profile.id,
    ipAddress: req.ip,
  });

  res.json({ ...updated, profileCompletion: percentage, missingFields: missing });
});

router.get('/card', authenticate, async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
    include: { district: true },
  });

  if (!profile) {
    return res.status(404).json({ error: 'Profile not found' });
  }

  const qrData = `${config.frontendUrl}/verify/${profile.farmerId}`;
  const qrCode = await QRCode.toDataURL(qrData);

  res.json({
    farmerId: profile.farmerId,
    fullName: profile.fullName,
    village: profile.village,
    district: profile.district.name,
    photoUrl: profile.photoUrl,
    qrCode,
    verifyUrl: qrData,
  });
});

router.get('/dashboard', authenticate, async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
    include: {
      district: true,
      crops: { include: { crop: true }, where: { isPrimary: true } },
    },
  });

  if (!profile) {
    return res.json({ hasProfile: false });
  }

  const [benefitCount, newBenefits, deadlines, unreadNotifications] = await Promise.all([
    prisma.farmerBenefitMatch.count({
      where: { farmerId: profile.id, relevance: { in: ['HIGH', 'MEDIUM'] } },
    }),
    prisma.farmerBenefitMatch.count({
      where: {
        farmerId: profile.id,
        isViewed: false,
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.farmerBenefitMatch.count({
      where: {
        farmerId: profile.id,
        benefit: {
          endDate: {
            gte: new Date(),
            lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        },
      },
    }),
    prisma.notification.count({
      where: { userId: req.user!.userId, isRead: false },
    }),
  ]);

  res.json({
    hasProfile: true,
    farmer: {
      fullName: profile.fullName,
      farmerId: profile.farmerId,
      village: profile.village,
      district: profile.district.name,
      profileCompletion: profile.profileCompletion,
      mainCrop: profile.crops[0]?.crop.nameHi || profile.crops[0]?.crop.name,
    },
    stats: {
      relevantBenefits: benefitCount,
      newBenefits,
      upcomingDeadlines: deadlines,
      unreadNotifications,
    },
  });
});

// Public verification endpoint (no sensitive data)
router.get('/verify/:farmerId', async (req, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { farmerId: req.params.farmerId },
    select: {
      farmerId: true,
      fullName: true,
      village: true,
      district: { select: { name: true } },
      farmingType: true,
      profileCompletion: true,
      createdAt: true,
    },
  });

  if (!profile) {
    return res.status(404).json({ error: 'Farmer not found', verified: false });
  }

  res.json({
    verified: true,
    farmerId: profile.farmerId,
    name: profile.fullName,
    village: profile.village,
    district: profile.district.name,
    registeredSince: profile.createdAt,
    disclaimer: 'This is a private farmer-support platform card. This is NOT a government-issued identity card.',
  });
});

// Mitra: register farmer on behalf
router.post(
  '/mitra/register',
  authenticate,
  authorize('FARMER_MITRA', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(registerSchema),
  async (req: AuthRequest, res) => {
    const mitra = await prisma.farmerMitra.findUnique({
      where: { userId: req.user!.userId },
    });

    const data = req.body;
    const mobile = data.mobile || req.user!.mobile;

    let user = await prisma.user.findUnique({ where: { mobile } });
    if (!user) {
      user = await prisma.user.create({
        data: { mobile, role: 'FARMER', notificationPrefs: { create: {} } },
      });
    }

    const existing = await prisma.farmerProfile.findUnique({ where: { userId: user.id } });
    if (existing) {
      return res.status(400).json({ error: 'Farmer already registered' });
    }

    const district = await prisma.district.findUnique({ where: { id: data.districtId } });
    if (!district) return res.status(400).json({ error: 'Invalid district' });

    const farmerIdCode = await generateFarmerId(district.code);
    const cropData: Array<{ cropId: string; isPrimary: boolean }> = [];
    if (data.mainCropIds) {
      for (const id of data.mainCropIds) cropData.push({ cropId: id, isPrimary: true });
    }
    if (data.secondaryCropIds) {
      for (const id of data.secondaryCropIds) cropData.push({ cropId: id, isPrimary: false });
    }

    const profile = await prisma.farmerProfile.create({
      data: {
        userId: user.id,
        farmerId: farmerIdCode,
        fullName: data.fullName,
        whatsappNumber: data.whatsappNumber || mobile,
        gender: data.gender,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        age: data.age,
        districtId: data.districtId,
        blockId: data.blockId,
        village: data.village,
        pincode: data.pincode,
        totalLandArea: data.totalLandArea,
        landUnit: data.landUnit || 'ACRE',
        landOwnership: data.landOwnership,
        irrigationType: data.irrigationType,
        farmingType: data.farmingType,
        cattleCount: data.cattleCount,
        buffaloCount: data.buffaloCount,
        poultryCount: data.poultryCount,
        hasTractor: data.hasTractor ?? false,
        isOrganic: data.isOrganic ?? false,
        fpoMember: data.fpoMember ?? false,
        farmerMitraId: mitra?.id,
        crops: cropData.length > 0 ? { create: cropData } : undefined,
      },
      include: { crops: { include: { crop: true } }, district: true },
    });

    const { percentage } = calculateProfileCompletion(profile);
    await prisma.farmerProfile.update({
      where: { id: profile.id },
      data: { profileCompletion: percentage },
    });

    if (mitra) {
      await prisma.farmerMitra.update({
        where: { id: mitra.id },
        data: {
          farmersRegistered: { increment: 1 },
          activeFarmers: { increment: 1 },
          successfulRegistrations: { increment: 1 },
          lastActivityAt: new Date(),
        },
      });
    }

    await matchFarmerToBenefits(profile.id);

    res.status(201).json({ ...profile, profileCompletion: percentage });
  }
);

router.get(
  '/mitra/farmers',
  authenticate,
  authorize('FARMER_MITRA', 'ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res) => {
    const mitra = await prisma.farmerMitra.findUnique({
      where: { userId: req.user!.userId },
    });

    const where = req.user!.role === 'FARMER_MITRA' && mitra
      ? { farmerMitraId: mitra.id }
      : {};

    const farmers = await prisma.farmerProfile.findMany({
      where,
      include: {
        district: true,
        crops: { include: { crop: true }, where: { isPrimary: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(farmers);
  }
);

export default router;
