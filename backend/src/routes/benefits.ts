import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, type AuthRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { matchBenefitToFarmers } from '../services/matchingService.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

const benefitSchema = z.object({
  name: z.string().min(2),
  nameHi: z.string().optional(),
  description: z.string().min(10),
  descriptionHi: z.string().optional(),
  category: z.enum([
    'AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'LIVESTOCK', 'IRRIGATION',
    'MACHINERY', 'INSURANCE', 'LOANS', 'TRAINING', 'SUBSIDY', 'SEEDS',
    'FERTILIZER', 'STORAGE', 'MARKET', 'FPO',
  ]),
  benefitType: z.enum(['SCHEME', 'SUBSIDY', 'TRAINING', 'LOAN', 'INSURANCE', 'MARKET', 'INFORMATION', 'OTHER']).optional(),
  status: z.enum(['DRAFT', 'UNDER_REVIEW', 'VERIFIED', 'PUBLISHED', 'EXPIRED']).optional(),
  stateCode: z.string().optional(),
  districtCodes: z.array(z.string()).optional(),
  blockCodes: z.array(z.string()).optional(),
  cropNames: z.array(z.string()).optional(),
  farmingTypes: z.array(z.enum(['AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'LIVESTOCK', 'MIXED_FARMING'])).optional(),
  irrigationTypes: z.array(z.enum(['BOREWELL', 'CANAL', 'RAINFED', 'POND', 'OTHER'])).optional(),
  minLandArea: z.number().optional(),
  maxLandArea: z.number().optional(),
  landUnit: z.enum(['ACRE', 'DECIMAL', 'HECTARE']).optional(),
  minAge: z.number().int().optional(),
  maxAge: z.number().int().optional(),
  requiresFpo: z.boolean().optional(),
  requiresOrganic: z.boolean().optional(),
  requiresTractor: z.boolean().optional(),
  incomeCriteria: z.string().optional(),
  requiredDocs: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  officialUrl: z.string().url().optional().or(z.literal('')),
  applicationUrl: z.string().url().optional().or(z.literal('')),
  sourceName: z.string().min(2),
  lastVerifiedAt: z.string().optional(),
});

router.get('/my-matches', authenticate, async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
  });

  if (!profile) {
    return res.json([]);
  }

  const { relevance, category, search } = req.query;

  const matches = await prisma.farmerBenefitMatch.findMany({
    where: {
      farmerId: profile.id,
      ...(relevance ? { relevance: relevance as 'HIGH' | 'MEDIUM' | 'LOW' } : {}),
      ...(category ? { benefit: { category: category as never } } : {}),
      ...(search
        ? {
            benefit: {
              OR: [
                { name: { contains: search as string, mode: 'insensitive' } },
                { nameHi: { contains: search as string, mode: 'insensitive' } },
                { description: { contains: search as string, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
      benefit: {
        status: { in: ['PUBLISHED', 'VERIFIED'] },
        OR: [{ endDate: null }, { endDate: { gte: new Date() } }],
      },
    },
    include: { benefit: true },
    orderBy: [{ relevance: 'asc' }, { relevanceScore: 'desc' }],
  });

  res.json(
    matches.map((m) => ({
      ...m.benefit,
      matchId: m.id,
      relevanceScore: m.relevanceScore,
      relevance: m.relevance,
      matchReasons: m.matchReasons,
      eligibilityChecks: m.eligibilityChecks,
      isViewed: m.isViewed,
      isSaved: m.isSaved,
    }))
  );
});

router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const benefit = await prisma.benefit.findUnique({ where: { id } });
  if (!benefit) {
    return res.status(404).json({ error: 'Benefit not found' });
  }

  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
  });

  if (profile) {
    const match = await prisma.farmerBenefitMatch.findUnique({
      where: { farmerId_benefitId: { farmerId: profile.id, benefitId: benefit.id } },
    });
    if (match && !match.isViewed) {
      await prisma.farmerBenefitMatch.update({
        where: { id: match.id },
        data: { isViewed: true },
      });
    }
    return res.json({ ...benefit, match });
  }

  res.json(benefit);
});

router.get('/', authenticate, async (req: AuthRequest, res) => {
  const { category, search, status } = req.query;
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(req.user!.role);

  const benefits = await prisma.benefit.findMany({
    where: {
      ...(isAdmin && status ? { status: status as never } : { status: { in: ['PUBLISHED', 'VERIFIED'] } }),
      ...(category ? { category: category as never } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search as string, mode: 'insensitive' } },
              { nameHi: { contains: search as string, mode: 'insensitive' } },
              { cropNames: { has: search as string } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.json(benefits);
});

router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  validateBody(benefitSchema),
  async (req: AuthRequest, res) => {
    const data = req.body;
    const benefit = await prisma.benefit.create({
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        lastVerifiedAt: data.lastVerifiedAt ? new Date(data.lastVerifiedAt) : new Date(),
        createdById: req.user!.userId,
        officialUrl: data.officialUrl || null,
        applicationUrl: data.applicationUrl || null,
      },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'CREATE_BENEFIT',
      entityType: 'Benefit',
      entityId: benefit.id,
      ipAddress: req.ip,
    });

    res.status(201).json(benefit);
  }
);

router.put(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  validateBody(benefitSchema.partial()),
  async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    const data = req.body;
    const benefit = await prisma.benefit.update({
      where: { id },
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        lastVerifiedAt: data.lastVerifiedAt ? new Date(data.lastVerifiedAt) : undefined,
        officialUrl: data.officialUrl === '' ? null : data.officialUrl,
        applicationUrl: data.applicationUrl === '' ? null : data.applicationUrl,
      },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'UPDATE_BENEFIT',
      entityType: 'Benefit',
      entityId: benefit.id,
      ipAddress: req.ip,
    });

    res.json(benefit);
  }
);

router.post(
  '/:id/publish',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    const benefit = await prisma.benefit.findUnique({ where: { id } });
    if (!benefit) return res.status(404).json({ error: 'Benefit not found' });

    if (!['VERIFIED', 'DRAFT', 'UNDER_REVIEW'].includes(benefit.status)) {
      return res.status(400).json({ error: 'Benefit cannot be published from current status' });
    }

    const updated = await prisma.benefit.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });

    const matchCount = await matchBenefitToFarmers(updated.id);

    await createAuditLog({
      userId: req.user!.userId,
      action: 'PUBLISH_BENEFIT',
      entityType: 'Benefit',
      entityId: updated.id,
      details: { matchCount },
      ipAddress: req.ip,
    });

    res.json({ benefit: updated, matchingFarmers: matchCount });
  }
);

router.post(
  '/:id/verify',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    const updated = await prisma.benefit.update({
      where: { id },
      data: { status: 'VERIFIED', lastVerifiedAt: new Date() },
    });
    res.json(updated);
  }
);

router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN', 'SUPER_ADMIN'),
  async (req: AuthRequest, res) => {
    const id = String(req.params.id);
    await prisma.benefit.update({
      where: { id },
      data: { status: 'EXPIRED' },
    });
    res.json({ message: 'Benefit expired' });
  }
);

export default router;
