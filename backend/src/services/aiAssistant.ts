import { prisma } from '../lib/prisma.js';

interface AssistantContext {
  benefits: Array<{
    name: string;
    nameHi: string | null;
    description: string;
    category: string;
    endDate: Date | null;
    sourceName: string;
    officialUrl: string | null;
    applicationUrl: string | null;
  }>;
  farmerProfile?: {
    fullName: string;
    farmerId: string;
    district: string;
    crops: string[];
    profileCompletion: number;
  };
}

export async function buildAssistantContext(userId: string): Promise<AssistantContext> {
  const farmer = await prisma.farmerProfile.findUnique({
    where: { userId },
    include: {
      district: true,
      crops: { include: { crop: true } },
      benefitMatches: {
        where: { relevance: { in: ['HIGH', 'MEDIUM'] } },
        include: { benefit: true },
        take: 10,
        orderBy: { relevanceScore: 'desc' },
      },
    },
  });

  const benefits = farmer
    ? farmer.benefitMatches.map((m) => m.benefit)
    : await prisma.benefit.findMany({
        where: { status: 'PUBLISHED' },
        take: 20,
      });

  return {
    benefits: benefits.map((b) => ({
      name: b.name,
      nameHi: b.nameHi,
      description: b.description,
      category: b.category,
      endDate: b.endDate,
      sourceName: b.sourceName,
      officialUrl: b.officialUrl,
      applicationUrl: b.applicationUrl,
    })),
    farmerProfile: farmer
      ? {
          fullName: farmer.fullName,
          farmerId: farmer.farmerId,
          district: farmer.district.name,
          crops: farmer.crops.map((c) => c.crop.name),
          profileCompletion: farmer.profileCompletion,
        }
      : undefined,
  };
}

export async function generateAssistantResponse(
  question: string,
  context: AssistantContext,
  language: 'hi' | 'en' = 'hi'
): Promise<string> {
  const { config } = await import('../config/index.js');

  const systemPrompt = language === 'hi'
    ? `आप Farmer Benefit Card प्लेटफ़ॉर्म के AI सहायक हैं। केवल verified डेटा का उपयोग करें। कभी भी सरकारी योजनाएँ न बनाएं। यदि जानकारी उपलब्ध नहीं है, तो कहें: "मुझे इस प्रश्न के लिए सत्यापित जानकारी नहीं मिली।" हमेशा आधिकारिक स्रोत बताएं।`
    : `You are the AI assistant for Farmer Benefit Card platform. Use ONLY verified data provided. NEVER invent government schemes. If information is unavailable, say: "I could not find verified information for this question." Always cite official sources when possible.`;

  const contextData = JSON.stringify(context, null, 2);

  if (config.openaiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: config.openaiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Verified platform data:\n${contextData}\n\nFarmer question: ${question}`,
            },
          ],
          temperature: 0.3,
          max_tokens: 500,
        }),
      });

      if (response.ok) {
        const data = await response.json() as { choices: Array<{ message: { content: string } }> };
        return data.choices[0]?.message?.content || getFallbackResponse(question, context, language);
      }
    } catch {
      // fall through to fallback
    }
  }

  return getFallbackResponse(question, context, language);
}

function getFallbackResponse(question: string, context: AssistantContext, language: 'hi' | 'en'): string {
  const q = question.toLowerCase();

  if (q.includes('benefit') || q.includes('योजना') || q.includes('scheme') || q.includes('mil sakta')) {
    if (context.benefits.length === 0) {
      return language === 'hi'
        ? 'मुझे आपके लिए कोई सत्यापित योजना नहीं मिली। कृपया अपनी प्रोफ़ाइल पूरी करें।'
        : 'I could not find verified benefits for you. Please complete your profile.';
    }

    const list = context.benefits
      .slice(0, 5)
      .map((b) => `• ${b.nameHi || b.name} (स्रोत: ${b.sourceName})`)
      .join('\n');

    return language === 'hi'
      ? `आपके प्रोफ़ाइल के आधार पर ये योजनाएँ प्रासंगिक हो सकती हैं:\n\n${list}\n\nनोट: पूर्ण पात्रता की पुष्टि के लिए आधिकारिक स्रोत देखें।`
      : `Based on your profile, these benefits may be relevant:\n\n${list}\n\nNote: Check official sources for complete eligibility verification.`;
  }

  if (q.includes('profile') || q.includes('प्रोफ़ाइल') || q.includes('update')) {
    const completion = context.farmerProfile?.profileCompletion ?? 0;
    return language === 'hi'
      ? `आपकी प्रोफ़ाइल ${completion}% पूर्ण है। प्रोफ़ाइल अपडेट करने के लिए "प्रोफ़ाइल" अनुभाग पर जाएं।`
      : `Your profile is ${completion}% complete. Go to the Profile section to update.`;
  }

  if (q.includes('document') || q.includes('दस्तावेज़')) {
    return language === 'hi'
      ? 'दस्तावेज़ अपलोड करने के लिए "मेरे दस्तावेज़" अनुभाग पर जाएं। आधार, जमीन के कागजात, और अन्य दस्तावेज़ अपलोड कर सकते हैं।'
      : 'Go to "My Documents" section to upload documents like Aadhaar, land papers, and others.';
  }

  if (q.includes('deadline') || q.includes('last date') || q.includes('अंतिम तिथि')) {
    const withDates = context.benefits.filter((b) => b.endDate);
    if (withDates.length === 0) {
      return language === 'hi'
        ? 'मुझे कोई आगामी अंतिम तिथि नहीं मिली।'
        : 'I could not find any upcoming deadlines.';
    }
    const dates = withDates
      .slice(0, 3)
      .map((b) => `• ${b.nameHi || b.name}: ${new Date(b.endDate!).toLocaleDateString('hi-IN')}`)
      .join('\n');
    return language === 'hi' ? `आगामी अंतिम तिथियाँ:\n${dates}` : `Upcoming deadlines:\n${dates}`;
  }

  return language === 'hi'
    ? 'मुझे इस प्रश्न के लिए सत्यापित जानकारी नहीं मिली। कृपया "मेरे लिए योजनाएँ" अनुभाग देखें या सहायता से संपर्क करें।'
    : 'I could not find verified information for this question. Please check the Benefits section or contact support.';
}
