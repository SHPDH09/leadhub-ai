import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, type AuthRequest } from '../middleware/auth.js';
import { config } from '../config/index.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

const uploadDir = config.uploadDir;
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  },
});

router.get('/', authenticate, async (req: AuthRequest, res) => {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId: req.user!.userId },
  });

  if (!profile) {
    return res.json([]);
  }

  const documents = await prisma.document.findMany({
    where: { farmerId: profile.id },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      name: true,
      status: true,
      expiryDate: true,
      createdAt: true,
      fileSize: true,
      mimeType: true,
    },
  });

  res.json(documents);
});

router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  async (req: AuthRequest, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    let profile = await prisma.farmerProfile.findUnique({
      where: { userId: req.user!.userId },
    });

    // Mitra can upload for assigned farmers
    const farmerId = req.body.farmerId;
    if (farmerId && ['FARMER_MITRA', 'ADMIN', 'SUPER_ADMIN'].includes(req.user!.role)) {
      profile = await prisma.farmerProfile.findUnique({ where: { id: farmerId } });
    }

    if (!profile) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Farmer profile not found' });
    }

    const document = await prisma.document.create({
      data: {
        farmerId: profile.id,
        type: req.body.type || 'OTHER',
        name: req.body.name || req.file.originalname,
        fileName: req.file.originalname,
        filePath: req.file.path,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : undefined,
        uploadedById: req.user!.userId,
      },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'UPLOAD_DOCUMENT',
      entityType: 'Document',
      entityId: document.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      id: document.id,
      type: document.type,
      name: document.name,
      status: document.status,
      createdAt: document.createdAt,
    });
  }
);

router.get('/:id/download', authenticate, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const document = await prisma.document.findUnique({
    where: { id },
    include: { farmer: true },
  });

  if (!document) {
    return res.status(404).json({ error: 'Document not found' });
  }

  const isOwner = document.farmer.userId === req.user!.userId;
  const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'FARMER_MITRA'].includes(req.user!.role);

  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (!fs.existsSync(document.filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.download(document.filePath, document.fileName);
});

router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const document = await prisma.document.findUnique({
    where: { id },
    include: { farmer: true },
  });

  if (!document) {
    return res.status(404).json({ error: 'Document not found' });
  }

  const isOwner = document.farmer.userId === req.user!.userId;
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(req.user!.role);

  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (fs.existsSync(document.filePath)) {
    fs.unlinkSync(document.filePath);
  }

  await prisma.document.delete({ where: { id: document.id } });
  res.json({ message: 'Document deleted' });
});

export default router;
