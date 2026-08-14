import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res) => {
  const { category, unread } = req.query;

  const notifications = await prisma.notification.findMany({
    where: {
      userId: req.user!.userId,
      ...(category ? { category: category as never } : {}),
      ...(unread === 'true' ? { isRead: false } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  res.json(notifications);
});

router.get('/unread-count', authenticate, async (req: AuthRequest, res) => {
  const count = await prisma.notification.count({
    where: { userId: req.user!.userId, isRead: false },
  });
  res.json({ count });
});

router.patch('/:id/read', authenticate, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const notification = await prisma.notification.findFirst({
    where: { id, userId: req.user!.userId },
  });

  if (!notification) {
    return res.status(404).json({ error: 'Notification not found' });
  }

  await prisma.notification.update({
    where: { id: notification.id },
    data: { isRead: true },
  });

  res.json({ message: 'Marked as read' });
});

router.patch('/read-all', authenticate, async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user!.userId, isRead: false },
    data: { isRead: true },
  });
  res.json({ message: 'All marked as read' });
});

router.get('/preferences', authenticate, async (req: AuthRequest, res) => {
  let prefs = await prisma.notificationPreference.findUnique({
    where: { userId: req.user!.userId },
  });

  if (!prefs) {
    prefs = await prisma.notificationPreference.create({
      data: { userId: req.user!.userId },
    });
  }

  res.json(prefs);
});

router.put('/preferences', authenticate, async (req: AuthRequest, res) => {
  const prefs = await prisma.notificationPreference.upsert({
    where: { userId: req.user!.userId },
    create: { userId: req.user!.userId, ...req.body },
    update: req.body,
  });
  res.json(prefs);
});

export default router;
