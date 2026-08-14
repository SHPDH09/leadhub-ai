import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/states', async (_req, res) => {
  const states = await prisma.state.findMany({
    include: { districts: { orderBy: { name: 'asc' } } },
  });
  res.json(states);
});

router.get('/districts', async (req, res) => {
  const { stateId } = req.query;
  const districts = await prisma.district.findMany({
    where: stateId ? { stateId: stateId as string } : {},
    orderBy: { name: 'asc' },
  });
  res.json(districts);
});

router.get('/blocks/:districtId', async (req, res) => {
  const blocks = await prisma.block.findMany({
    where: { districtId: req.params.districtId },
    orderBy: { name: 'asc' },
  });
  res.json(blocks);
});

router.get('/crops', async (_req, res) => {
  const crops = await prisma.crop.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });
  res.json(crops);
});

// FPO panel routes
router.get('/fpo/dashboard', authenticate, authorize('FPO_ADMIN', 'ADMIN', 'SUPER_ADMIN'), async (req: AuthRequest, res) => {
  const fpo = await prisma.fpo.findUnique({
    where: { adminUserId: req.user!.userId },
    include: {
      members: { include: { farmer: { include: { district: true, crops: { include: { crop: true } } } } } },
      farmers: { include: { crops: { include: { crop: true } } } },
    },
  });

  if (!fpo) {
    return res.status(404).json({ error: 'FPO not found' });
  }

  const cropDistribution: Record<string, number> = {};
  for (const farmer of fpo.farmers) {
    for (const fc of farmer.crops) {
      const name = fc.crop.nameHi || fc.crop.name;
      cropDistribution[name] = (cropDistribution[name] || 0) + 1;
    }
  }

  res.json({
    fpo: { id: fpo.id, name: fpo.name, nameHi: fpo.nameHi },
    stats: {
      totalMembers: fpo.farmers.length,
      activeMembers: fpo.farmers.filter((f) => f.profileCompletion > 50).length,
    },
    cropDistribution,
    members: fpo.farmers.map((f) => ({
      id: f.id,
      farmerId: f.farmerId,
      fullName: f.fullName,
      village: f.village,
      profileCompletion: f.profileCompletion,
      mainCrop: f.crops.find((c) => c.isPrimary)?.crop.nameHi,
    })),
  });
});

export default router;
