import type { FarmerProfile, FarmerCrop, Crop } from '@prisma/client';

type ProfileWithCrops = FarmerProfile & {
  crops: (FarmerCrop & { crop: Crop })[];
};

interface MissingField {
  field: string;
  fieldHi: string;
}

const FIELD_WEIGHTS: Record<string, number> = {
  fullName: 5,
  whatsappNumber: 5,
  gender: 5,
  dateOfBirth: 5,
  village: 5,
  pincode: 5,
  blockId: 5,
  totalLandArea: 10,
  landOwnership: 5,
  irrigationType: 10,
  farmingType: 10,
  mainCrop: 15,
  secondaryCrop: 5,
  cattleCount: 3,
  buffaloCount: 3,
  poultryCount: 3,
  hasTractor: 2,
  photoUrl: 5,
};

export function calculateProfileCompletion(profile: ProfileWithCrops): {
  percentage: number;
  missing: MissingField[];
} {
  const missing: MissingField[] = [];
  let score = 0;
  let maxScore = 0;

  const checks: Array<{ key: string; field: string; fieldHi: string; filled: boolean; weight: number }> = [
    { key: 'fullName', field: 'Full Name', fieldHi: 'पूरा नाम', filled: !!profile.fullName, weight: FIELD_WEIGHTS.fullName },
    { key: 'whatsappNumber', field: 'WhatsApp Number', fieldHi: 'व्हाट्सऐप नंबर', filled: !!profile.whatsappNumber, weight: FIELD_WEIGHTS.whatsappNumber },
    { key: 'gender', field: 'Gender', fieldHi: 'लिंग', filled: !!profile.gender, weight: FIELD_WEIGHTS.gender },
    { key: 'dateOfBirth', field: 'Date of Birth', fieldHi: 'जन्म तिथि', filled: !!profile.dateOfBirth, weight: FIELD_WEIGHTS.dateOfBirth },
    { key: 'village', field: 'Village', fieldHi: 'गाँव', filled: !!profile.village, weight: FIELD_WEIGHTS.village },
    { key: 'pincode', field: 'Pincode', fieldHi: 'पिनकोड', filled: !!profile.pincode, weight: FIELD_WEIGHTS.pincode },
    { key: 'blockId', field: 'Block', fieldHi: 'ब्लॉक', filled: !!profile.blockId, weight: FIELD_WEIGHTS.blockId },
    { key: 'totalLandArea', field: 'Land Area', fieldHi: 'जमीन का क्षेत्रफल', filled: profile.totalLandArea != null && profile.totalLandArea > 0, weight: FIELD_WEIGHTS.totalLandArea },
    { key: 'landOwnership', field: 'Land Ownership', fieldHi: 'जमीन का स्वामित्व', filled: !!profile.landOwnership, weight: FIELD_WEIGHTS.landOwnership },
    { key: 'irrigationType', field: 'Irrigation Type', fieldHi: 'सिंचाई का प्रकार', filled: !!profile.irrigationType, weight: FIELD_WEIGHTS.irrigationType },
    { key: 'farmingType', field: 'Farming Type', fieldHi: 'खेती का प्रकार', filled: !!profile.farmingType, weight: FIELD_WEIGHTS.farmingType },
    { key: 'mainCrop', field: 'Main Crop', fieldHi: 'मुख्य फसल', filled: profile.crops.some((c) => c.isPrimary), weight: FIELD_WEIGHTS.mainCrop },
    { key: 'secondaryCrop', field: 'Secondary Crop', fieldHi: 'द्वितीयक फसल', filled: profile.crops.some((c) => !c.isPrimary), weight: FIELD_WEIGHTS.secondaryCrop },
    { key: 'cattleCount', field: 'Cattle Count', fieldHi: 'पशु संख्या', filled: profile.cattleCount != null, weight: FIELD_WEIGHTS.cattleCount },
    { key: 'photoUrl', field: 'Photo', fieldHi: 'फोटो', filled: !!profile.photoUrl, weight: FIELD_WEIGHTS.photoUrl },
  ];

  for (const check of checks) {
    maxScore += check.weight;
    if (check.filled) {
      score += check.weight;
    } else {
      missing.push({ field: check.field, fieldHi: check.fieldHi });
    }
  }

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  return { percentage, missing };
}
