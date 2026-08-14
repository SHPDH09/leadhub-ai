import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { generateOtp, signToken } from '../utils/auth.js';
import { config } from '../config/index.js';
import { validateBody } from '../middleware/validate.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

const sendOtpSchema = z.object({
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number'),
});

const verifyOtpSchema = z.object({
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  otp: z.string().length(6),
});

router.post('/send-otp', validateBody(sendOtpSchema), async (req, res) => {
  const { mobile } = req.body;

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + config.otpExpiryMinutes * 60 * 1000);

  await prisma.otpSession.create({
    data: { mobile, otp, expiresAt },
  });

  // In production, send via SMS gateway
  const response: Record<string, unknown> = {
    message: 'OTP sent successfully',
    messageHi: 'OTP भेजा गया',
  };

  if (config.nodeEnv === 'development') {
    response.devOtp = otp;
  }

  res.json(response);
});

router.post('/verify-otp', validateBody(verifyOtpSchema), async (req, res) => {
  const { mobile, otp } = req.body;

  const session = await prisma.otpSession.findFirst({
    where: {
      mobile,
      otp,
      verified: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!session) {
    return res.status(400).json({ error: 'Invalid or expired OTP', errorHi: 'अमान्य या समाप्त OTP' });
  }

  await prisma.otpSession.update({
    where: { id: session.id },
    data: { verified: true },
  });

  let user = await prisma.user.findUnique({ where: { mobile } });

  if (!user) {
    user = await prisma.user.create({
      data: {
        mobile,
        role: 'FARMER',
        notificationPrefs: { create: {} },
      },
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signToken({ userId: user.id, mobile: user.mobile, role: user.role });

  const farmerProfile = await prisma.farmerProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, farmerId: true, fullName: true },
  });

  await createAuditLog({
    userId: user.id,
    action: 'LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress: req.ip,
  });

  res.json({
    token,
    user: {
      id: user.id,
      mobile: user.mobile,
      role: user.role,
      hasProfile: !!farmerProfile,
      farmerProfile,
    },
  });
});

router.get('/me', authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      mobile: true,
      email: true,
      role: true,
      isActive: true,
      farmerProfile: {
        select: { id: true, farmerId: true, fullName: true, profileCompletion: true },
      },
      farmerMitra: { select: { id: true, name: true } },
      fpoAdmin: { select: { id: true, name: true } },
    },
  });

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json(user);
});

export default router;
