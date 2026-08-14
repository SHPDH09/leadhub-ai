import type {
  Benefit,
  FarmerProfile,
  FarmerCrop,
  Crop,
  District,
  MatchRelevance,
  IrrigationType,
  FarmingType,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';

type FarmerWithRelations = FarmerProfile & {
  crops: (FarmerCrop & { crop: Crop })[];
  district: District;
};

interface EligibilityCheck {
  label: string;
  labelHi: string;
  status: 'pass' | 'warning' | 'fail' | 'unknown';
}

interface MatchResult {
  relevanceScore: number;
  relevance: MatchRelevance;
  matchReasons: string[];
  eligibilityChecks: EligibilityCheck[];
}

function convertToAcres(area: number, unit: string): number {
  switch (unit) {
    case 'HECTARE':
      return area * 2.471;
    case 'DECIMAL':
      return area / 100;
    default:
      return area;
  }
}

export function computeMatch(farmer: FarmerWithRelations, benefit: Benefit): MatchResult | null {
  if (benefit.status !== 'PUBLISHED' && benefit.status !== 'VERIFIED') {
    return null;
  }

  if (benefit.endDate && new Date(benefit.endDate) < new Date()) {
    return null;
  }

  let score = 0;
  const maxScore = 100;
  const matchReasons: string[] = [];
  const eligibilityChecks: EligibilityCheck[] = [];

  // State check
  if (benefit.stateCode && benefit.stateCode !== 'BR') {
    return null;
  }
  eligibilityChecks.push({
    label: 'Location (Bihar)',
    labelHi: 'स्थान (बिहार)',
    status: 'pass',
  });
  score += 15;

  // District check
  if (benefit.districtCodes.length > 0) {
    const districtMatch = benefit.districtCodes.includes(farmer.district.code);
    eligibilityChecks.push({
      label: 'District',
      labelHi: 'जिला',
      status: districtMatch ? 'pass' : 'fail',
    });
    if (!districtMatch) return null;
    score += 20;
    matchReasons.push(`You are located in ${farmer.district.name}`);
  } else {
    eligibilityChecks.push({ label: 'District', labelHi: 'जिला', status: 'pass' });
    score += 10;
  }

  // Crop check
  const farmerCropNames = farmer.crops.map((c) => c.crop.name.toLowerCase());
  if (benefit.cropNames.length > 0) {
    const matchedCrops = benefit.cropNames.filter((c) =>
      farmerCropNames.includes(c.toLowerCase())
    );
    const cropMatch = matchedCrops.length > 0;
    eligibilityChecks.push({
      label: 'Crop',
      labelHi: 'फसल',
      status: cropMatch ? 'pass' : 'fail',
    });
    if (!cropMatch) return null;
    score += 25;
    matchReasons.push(`You grow ${matchedCrops.join(', ')}`);
  } else {
    eligibilityChecks.push({ label: 'Crop', labelHi: 'फसल', status: 'pass' });
    score += 10;
  }

  // Farming type
  if (benefit.farmingTypes.length > 0 && farmer.farmingType) {
    const farmingMatch = benefit.farmingTypes.includes(farmer.farmingType);
    eligibilityChecks.push({
      label: 'Farming Type',
      labelHi: 'खेती का प्रकार',
      status: farmingMatch ? 'pass' : 'warning',
    });
    if (farmingMatch) {
      score += 15;
      matchReasons.push(`Your farming type matches`);
    }
  }

  // Irrigation
  if (benefit.irrigationTypes.length > 0 && farmer.irrigationType) {
    const irrigationMatch = benefit.irrigationTypes.includes(farmer.irrigationType);
    eligibilityChecks.push({
      label: 'Irrigation',
      labelHi: 'सिंचाई',
      status: irrigationMatch ? 'pass' : 'warning',
    });
    if (irrigationMatch) score += 10;
  }

  // Land area
  if (benefit.minLandArea != null && farmer.totalLandArea != null) {
    const acres = convertToAcres(farmer.totalLandArea, farmer.landUnit);
    const benefitAcres = benefit.landUnit
      ? convertToAcres(benefit.minLandArea, benefit.landUnit)
      : benefit.minLandArea;
    const landMatch = acres >= benefitAcres;
    eligibilityChecks.push({
      label: 'Land Area',
      labelHi: 'जमीन का क्षेत्रफल',
      status: landMatch ? 'pass' : 'warning',
    });
    if (landMatch) score += 10;
  }

  // Age
  if (benefit.minAge != null && farmer.age != null) {
    const ageMatch = farmer.age >= benefit.minAge && (!benefit.maxAge || farmer.age <= benefit.maxAge);
    eligibilityChecks.push({
      label: 'Age',
      labelHi: 'आयु',
      status: ageMatch ? 'pass' : 'warning',
    });
    if (ageMatch) score += 5;
  }

  // FPO requirement
  if (benefit.requiresFpo) {
    eligibilityChecks.push({
      label: 'FPO Membership',
      labelHi: 'FPO सदस्यता',
      status: farmer.fpoMember ? 'pass' : 'warning',
    });
    if (farmer.fpoMember) score += 5;
  }

  // Organic requirement
  if (benefit.requiresOrganic) {
    eligibilityChecks.push({
      label: 'Organic Farming',
      labelHi: 'जैविक खेती',
      status: farmer.isOrganic ? 'pass' : 'warning',
    });
    if (farmer.isOrganic) score += 5;
  }

  // Documents
  if (benefit.requiredDocs.length > 0) {
    eligibilityChecks.push({
      label: 'Documents Required',
      labelHi: 'दस्तावेज़ आवश्यक',
      status: 'warning',
    });
  }

  const relevanceScore = Math.min(score, maxScore);
  let relevance: MatchRelevance;
  if (relevanceScore >= 70) relevance = 'HIGH';
  else if (relevanceScore >= 45) relevance = 'MEDIUM';
  else relevance = 'LOW';

  return { relevanceScore, relevance, matchReasons, eligibilityChecks };
}

export async function matchFarmerToBenefits(farmerId: string): Promise<number> {
  const farmer = await prisma.farmerProfile.findUnique({
    where: { id: farmerId },
    include: {
      crops: { include: { crop: true } },
      district: true,
    },
  });

  if (!farmer) return 0;

  const benefits = await prisma.benefit.findMany({
    where: {
      status: { in: ['PUBLISHED', 'VERIFIED'] },
      OR: [{ endDate: null }, { endDate: { gte: new Date() } }],
    },
  });

  let matchCount = 0;

  for (const benefit of benefits) {
    const result = computeMatch(farmer, benefit);
    if (!result) continue;

    await prisma.farmerBenefitMatch.upsert({
      where: {
        farmerId_benefitId: { farmerId: farmer.id, benefitId: benefit.id },
      },
      create: {
        farmerId: farmer.id,
        benefitId: benefit.id,
        relevanceScore: result.relevanceScore,
        relevance: result.relevance,
        matchReasons: result.matchReasons,
        eligibilityChecks: result.eligibilityChecks as object,
      },
      update: {
        relevanceScore: result.relevanceScore,
        relevance: result.relevance,
        matchReasons: result.matchReasons,
        eligibilityChecks: result.eligibilityChecks as object,
      },
    });
    matchCount++;
  }

  return matchCount;
}

export async function matchBenefitToFarmers(benefitId: string): Promise<number> {
  const benefit = await prisma.benefit.findUnique({ where: { id: benefitId } });
  if (!benefit) return 0;

  const farmers = await prisma.farmerProfile.findMany({
    include: {
      crops: { include: { crop: true } },
      district: true,
      user: true,
    },
  });

  let matchCount = 0;
  const matchedUserIds: string[] = [];

  for (const farmer of farmers) {
    const result = computeMatch(farmer, benefit);
    if (!result) continue;

    await prisma.farmerBenefitMatch.upsert({
      where: {
        farmerId_benefitId: { farmerId: farmer.id, benefitId: benefit.id },
      },
      create: {
        farmerId: farmer.id,
        benefitId: benefit.id,
        relevanceScore: result.relevanceScore,
        relevance: result.relevance,
        matchReasons: result.matchReasons,
        eligibilityChecks: result.eligibilityChecks as object,
      },
      update: {
        relevanceScore: result.relevanceScore,
        relevance: result.relevance,
        matchReasons: result.matchReasons,
        eligibilityChecks: result.eligibilityChecks as object,
      },
    });

    matchedUserIds.push(farmer.userId);
    matchCount++;
  }

  // Send notifications for new benefit
  if (benefit.status === 'PUBLISHED' && matchedUserIds.length > 0) {
    const prefs = await prisma.notificationPreference.findMany({
      where: { userId: { in: matchedUserIds }, newBenefits: true, inAppEnabled: true },
    });
    const eligibleUserIds = new Set(prefs.map((p) => p.userId));

    for (const userId of matchedUserIds) {
      if (!eligibleUserIds.has(userId)) continue;

      await prisma.notification.create({
        data: {
          userId,
          category: 'NEW_BENEFIT',
          title: 'New benefit may be relevant to you',
          titleHi: 'आपके लिए नई योजना उपलब्ध हो सकती है',
          description: `A new ${benefit.category.toLowerCase()} benefit "${benefit.name}" may be relevant based on your profile.`,
          descriptionHi: `आपकी प्रोफ़ाइल के आधार पर नई योजना "${benefit.nameHi || benefit.name}" आपके लिए प्रासंगिक हो सकती है।`,
          source: benefit.sourceName,
          actionUrl: `/benefits/${benefit.id}`,
          benefitId: benefit.id,
        },
      });
    }
  }

  return matchCount;
}

export async function expireBenefits(): Promise<number> {
  const expired = await prisma.benefit.updateMany({
    where: {
      status: { in: ['PUBLISHED', 'VERIFIED'] },
      endDate: { lt: new Date() },
    },
    data: { status: 'EXPIRED' },
  });
  return expired.count;
}
