import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { buildAssistantContext, generateAssistantResponse } from '../services/aiAssistant.js';

const router = Router();

const chatSchema = z.object({
  question: z.string().min(1).max(500),
  language: z.enum(['hi', 'en']).optional(),
});

router.post('/chat', authenticate, validateBody(chatSchema), async (req: AuthRequest, res) => {
  const { question, language = 'hi' } = req.body;

  const context = await buildAssistantContext(req.user!.userId);
  const answer = await generateAssistantResponse(question, context, language);

  res.json({
    answer,
    disclaimer: 'This platform is not a government website. Information is based on verified platform data only.',
    disclaimerHi: 'यह प्लेटफ़ॉर्म सरकारी वेबसाइट नहीं है। जानकारी केवल सत्यापित प्लेटफ़ॉर्म डेटा पर आधारित है।',
  });
});

export default router;
