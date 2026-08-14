import { prisma } from '../lib/prisma.js';

const STATE_CODE = 'BR';

export async function generateFarmerId(districtCode: string): Promise<string> {
  const code = districtCode.toUpperCase().slice(0, 3);

  const sequence = await prisma.farmerIdSequence.upsert({
    where: { districtCode: code },
    create: { districtCode: code, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });

  const number = sequence.lastNumber.toString().padStart(6, '0');
  return `FBC-${STATE_CODE}-${code}-${number}`;
}
