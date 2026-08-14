import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // State: Bihar
  const bihar = await prisma.state.upsert({
    where: { code: 'BR' },
    create: { name: 'Bihar', nameHi: 'बिहार', code: 'BR' },
    update: {},
  });

  // Districts
  const districts = [
    { name: 'Muzaffarpur', nameHi: 'मुज़फ्फरपुर', code: 'MUZ' },
    { name: 'Vaishali', nameHi: 'वैशाली', code: 'VAI' },
  ];

  const districtRecords: Record<string, string> = {};
  for (const d of districts) {
    const district = await prisma.district.upsert({
      where: { stateId_code: { stateId: bihar.id, code: d.code } },
      create: { ...d, stateId: bihar.id },
      update: {},
    });
    districtRecords[d.code] = district.id;
  }

  // Blocks
  const blocks = [
    { districtCode: 'MUZ', name: 'Muzaffarpur Sadar', nameHi: 'मुज़फ्फरपुर सदर' },
    { districtCode: 'MUZ', name: 'Sakra', nameHi: 'सकरा' },
    { districtCode: 'MUZ', name: 'Kanti', nameHi: 'कांती' },
    { districtCode: 'MUZ', name: 'Minapur', nameHi: 'मीनापुर' },
    { districtCode: 'VAI', name: 'Hajipur', nameHi: 'हाजीपुर' },
    { districtCode: 'VAI', name: 'Mahua', nameHi: 'महुआ' },
    { districtCode: 'VAI', name: 'Raghopur', nameHi: 'राघोपुर' },
  ];

  for (const b of blocks) {
    const existing = await prisma.block.findFirst({
      where: { districtId: districtRecords[b.districtCode], name: b.name },
    });
    if (!existing) {
      await prisma.block.create({
        data: { name: b.name, nameHi: b.nameHi, districtId: districtRecords[b.districtCode] },
      });
    }
  }

  // Crops
  const crops = [
    { name: 'Litchi', nameHi: 'लीची', category: 'Horticulture' },
    { name: 'Vegetables', nameHi: 'सब्जियाँ', category: 'Horticulture' },
    { name: 'Wheat', nameHi: 'गेहूँ', category: 'Agriculture' },
    { name: 'Rice', nameHi: 'धान', category: 'Agriculture' },
    { name: 'Maize', nameHi: 'मक्का', category: 'Agriculture' },
    { name: 'Potato', nameHi: 'आलू', category: 'Agriculture' },
    { name: 'Mango', nameHi: 'आम', category: 'Horticulture' },
    { name: 'Banana', nameHi: 'केला', category: 'Horticulture' },
  ];

  for (const c of crops) {
    const existing = await prisma.crop.findFirst({ where: { name: c.name } });
    if (!existing) {
      await prisma.crop.create({ data: c });
    }
  }

  // Admin user
  const adminMobile = '9999999999';
  let adminUser = await prisma.user.findUnique({ where: { mobile: adminMobile } });
  if (!adminUser) {
    adminUser = await prisma.user.create({
      data: {
        mobile: adminMobile,
        role: 'SUPER_ADMIN',
        notificationPrefs: { create: {} },
      },
    });
  }

  // Farmer Mitra
  const mitraMobile = '8888888888';
  let mitraUser = await prisma.user.findUnique({ where: { mobile: mitraMobile } });
  if (!mitraUser) {
    mitraUser = await prisma.user.create({
      data: {
        mobile: mitraMobile,
        role: 'FARMER_MITRA',
        notificationPrefs: { create: {} },
      },
    });
  }

  await prisma.farmerMitra.upsert({
    where: { userId: mitraUser.id },
    create: {
      userId: mitraUser.id,
      name: 'Ram Kumar',
      village: 'Sakra',
      districtId: districtRecords['MUZ'],
    },
    update: {},
  });

  // Sample verified benefits (using real Bihar govt program references - informational only)
  const benefits = [
    {
      name: 'PM-KISAN Samman Nidhi',
      nameHi: 'पीएम-किसान सम्मान निधि',
      description:
        'Central government income support scheme providing financial assistance to eligible landholding farmer families. Farmers receive instalments directly in bank accounts. Verify eligibility on the official PM-KISAN portal.',
      descriptionHi:
        'केंद्र सरकार की आय सहायता योजना जो पात्र भूमिधारक किसान परिवारों को वित्तीय सहायता प्रदान करती है। किसानों को बैंक खातों में सीधे किस्त मिलती है। पात्रता की पुष्टि आधिकारिक पोर्टल पर करें।',
      category: 'AGRICULTURE' as const,
      benefitType: 'SCHEME' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: [],
      cropNames: [],
      farmingTypes: ['AGRICULTURE' as const, 'HORTICULTURE' as const, 'MIXED_FARMING' as const],
      requiredDocs: ['Aadhaar', 'Bank Account Details', 'Land Records'],
      officialUrl: 'https://pmkisan.gov.in/',
      applicationUrl: 'https://pmkisan.gov.in/BeneficiaryStatus.aspx',
      sourceName: 'Ministry of Agriculture & Farmers Welfare, GoI',
      lastVerifiedAt: new Date('2026-01-15'),
      publishedAt: new Date(),
    },
    {
      name: 'Bihar Horticulture Development Scheme',
      nameHi: 'बिहार बागवानी विकास योजना',
      description:
        'State horticulture development support for farmers growing fruits and vegetables in Bihar. Includes subsidies for planting material and technical support. Contact Bihar Horticulture Department for current eligibility.',
      descriptionHi:
        'बिहार में फल और सब्जी उगाने वाले किसानों के लिए राज्य बागवानी विकास सहायता। रोपण सामग्री सब्सिडी और तकनीकी सहायता शामिल है। वर्तमान पात्रता के लिए बिहार बागवानी विभाग से संपर्क करें।',
      category: 'HORTICULTURE' as const,
      benefitType: 'SUBSIDY' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: ['MUZ', 'VAI'],
      cropNames: ['Litchi', 'Vegetables', 'Mango'],
      farmingTypes: ['HORTICULTURE' as const],
      irrigationTypes: ['BOREWELL' as const, 'CANAL' as const, 'POND' as const],
      requiredDocs: ['Aadhaar', 'Land Documents'],
      officialUrl: 'https://horticulture.bihar.gov.in/',
      sourceName: 'Bihar Horticulture Department',
      lastVerifiedAt: new Date('2026-02-01'),
      endDate: new Date('2026-12-31'),
      publishedAt: new Date(),
    },
    {
      name: 'Litchi Cultivation Support - Muzaffarpur',
      nameHi: 'लीची खेती सहायता - मुज़फ्फरपुर',
      description:
        'Horticulture support program focused on litchi farmers in Muzaffarpur district. May include training, planting material subsidies, and market linkage support. Verify current details with district horticulture office.',
      descriptionHi:
        'मुज़फ्फरपुर जिले में लीची किसानों के लिए बागवानी सहायता कार्यक्रम। प्रशिक्षण, रोपण सामग्री सब्सिडी और बाज़ार संपर्क सहायता शामिल हो सकती है। जिला बागवानी कार्यालय से वर्तमान विवरण सत्यापित करें।',
      category: 'HORTICULTURE' as const,
      benefitType: 'TRAINING' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: ['MUZ'],
      cropNames: ['Litchi'],
      farmingTypes: ['HORTICULTURE' as const],
      minLandArea: 0.5,
      landUnit: 'ACRE' as const,
      requiredDocs: ['Aadhaar', 'Land Documents'],
      officialUrl: 'https://horticulture.bihar.gov.in/',
      sourceName: 'Bihar Horticulture Department - Muzaffarpur',
      lastVerifiedAt: new Date('2026-03-01'),
      endDate: new Date('2026-08-25'),
      publishedAt: new Date(),
    },
    {
      name: 'PMFBY Crop Insurance',
      nameHi: 'पीएम फसल बीमा योजना',
      description:
        'Pradhan Mantri Fasal Bima Yojana provides crop insurance coverage against natural calamities. Premium rates are subsidized. Check enrollment periods and crops covered on the official portal.',
      descriptionHi:
        'प्रधानमंत्री फसल बीमा योजना प्राकृतिक आपदाओं के खिलाफ फसल बीमा कवरेज प्रदान करती है। प्रीमियम दरें सब्सिडी वाली हैं। नामांकन अवधि और कवर की गई फसलें आधिकारिक पोर्टल पर देखें।',
      category: 'INSURANCE' as const,
      benefitType: 'INSURANCE' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: [],
      cropNames: ['Wheat', 'Rice', 'Maize', 'Vegetables'],
      farmingTypes: ['AGRICULTURE' as const],
      requiredDocs: ['Aadhaar', 'Bank Account', 'Land Records', 'Sowing Certificate'],
      officialUrl: 'https://pmfby.gov.in/',
      applicationUrl: 'https://pmfby.gov.in/',
      sourceName: 'Ministry of Agriculture & Farmers Welfare, GoI',
      lastVerifiedAt: new Date('2026-01-20'),
      publishedAt: new Date(),
    },
    {
      name: 'Kisan Credit Card (KCC)',
      nameHi: 'किसान क्रेडिट कार्ड (KCC)',
      description:
        'Kisan Credit Card provides farmers with timely access to credit for crop production and allied activities. Apply through participating banks. Interest subvention available for timely repayment.',
      descriptionHi:
        'किसान क्रेडिट कार्ड किसानों को फसल उत्पादन और संबद्ध गतिविधियों के लिए समय पर ऋण की पहुँच प्रदान करता है। भाग लेने वाले बैंकों के माध्यम से आवेदन करें। समय पर भुगतान पर ब्याज छूट उपलब्ध।',
      category: 'LOANS' as const,
      benefitType: 'LOAN' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: [],
      cropNames: [],
      farmingTypes: ['AGRICULTURE' as const, 'HORTICULTURE' as const, 'DAIRY' as const, 'MIXED_FARMING' as const],
      requiredDocs: ['Aadhaar', 'Land Documents', 'Bank Account'],
      officialUrl: 'https://www.nabard.org/',
      sourceName: 'NABARD / RBI',
      lastVerifiedAt: new Date('2026-01-10'),
      publishedAt: new Date(),
    },
    {
      name: 'Vegetable Cultivation Support - Vaishali',
      nameHi: 'सब्जी खेती सहायता - वैशाली',
      description:
        'Support program for vegetable farmers in Vaishali district including training on modern cultivation practices and potential market linkage. Contact district agriculture office for enrollment.',
      descriptionHi:
        'वैशाली जिले में सब्जी किसानों के लिए सहायता कार्यक्रम जिसमें आधुनिक खेती प्रशिक्षण और संभावित बाज़ार संपर्क शामिल है। नामांकन के लिए जिला कृषि कार्यालय से संपर्क करें।',
      category: 'AGRICULTURE' as const,
      benefitType: 'TRAINING' as const,
      status: 'PUBLISHED' as const,
      stateCode: 'BR',
      districtCodes: ['VAI'],
      cropNames: ['Vegetables', 'Potato'],
      farmingTypes: ['AGRICULTURE' as const, 'HORTICULTURE' as const],
      requiredDocs: ['Aadhaar'],
      officialUrl: 'https://krishi.bihar.gov.in/',
      sourceName: 'Bihar Agriculture Department - Vaishali',
      lastVerifiedAt: new Date('2026-02-15'),
      endDate: new Date('2026-09-30'),
      publishedAt: new Date(),
    },
  ];

  for (const b of benefits) {
    const existing = await prisma.benefit.findFirst({ where: { name: b.name } });
    if (!existing) {
      await prisma.benefit.create({ data: b });
    }
  }

  console.log('Seed completed!');
  console.log('Admin login mobile: 9999999999 (OTP: 123456 in dev)');
  console.log('Farmer Mitra mobile: 8888888888 (OTP: 123456 in dev)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
