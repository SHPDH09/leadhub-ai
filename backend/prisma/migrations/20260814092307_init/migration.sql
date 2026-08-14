-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('FARMER', 'FARMER_MITRA', 'FPO_ADMIN', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "LandUnit" AS ENUM ('ACRE', 'DECIMAL', 'HECTARE');

-- CreateEnum
CREATE TYPE "LandOwnership" AS ENUM ('OWN', 'LEASED', 'FAMILY_LAND');

-- CreateEnum
CREATE TYPE "IrrigationType" AS ENUM ('BOREWELL', 'CANAL', 'RAINFED', 'POND', 'OTHER');

-- CreateEnum
CREATE TYPE "FarmingType" AS ENUM ('AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'LIVESTOCK', 'MIXED_FARMING');

-- CreateEnum
CREATE TYPE "BenefitCategory" AS ENUM ('AGRICULTURE', 'HORTICULTURE', 'DAIRY', 'LIVESTOCK', 'IRRIGATION', 'MACHINERY', 'INSURANCE', 'LOANS', 'TRAINING', 'SUBSIDY', 'SEEDS', 'FERTILIZER', 'STORAGE', 'MARKET', 'FPO');

-- CreateEnum
CREATE TYPE "BenefitStatus" AS ENUM ('DRAFT', 'UNDER_REVIEW', 'VERIFIED', 'PUBLISHED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BenefitType" AS ENUM ('SCHEME', 'SUBSIDY', 'TRAINING', 'LOAN', 'INSURANCE', 'MARKET', 'INFORMATION', 'OTHER');

-- CreateEnum
CREATE TYPE "MatchRelevance" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('IMPORTANT', 'NEW_BENEFIT', 'DEADLINE', 'FARMING', 'MARKET', 'DOCUMENTS', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'SMS', 'WHATSAPP', 'EMAIL');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('AADHAAR', 'LAND_DOCUMENT', 'INCOME_CERTIFICATE', 'CASTE_CERTIFICATE', 'BANK_DOCUMENT', 'FARMER_CERTIFICATE', 'OTHER');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'FARMER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpSession" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "otp" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "State" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "State_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "District" (
    "id" TEXT NOT NULL,
    "stateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "District_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Block" (
    "id" TEXT NOT NULL,
    "districtId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Block_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Crop" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL,
    "category" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Crop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "whatsappNumber" TEXT,
    "gender" "Gender",
    "dateOfBirth" TIMESTAMP(3),
    "age" INTEGER,
    "village" TEXT NOT NULL,
    "pincode" TEXT,
    "districtId" TEXT NOT NULL,
    "blockId" TEXT,
    "totalLandArea" DOUBLE PRECISION,
    "landUnit" "LandUnit" NOT NULL DEFAULT 'ACRE',
    "landOwnership" "LandOwnership",
    "irrigationType" "IrrigationType",
    "farmingType" "FarmingType",
    "cattleCount" INTEGER,
    "buffaloCount" INTEGER,
    "poultryCount" INTEGER,
    "hasTractor" BOOLEAN NOT NULL DEFAULT false,
    "otherEquipment" TEXT,
    "isOrganic" BOOLEAN NOT NULL DEFAULT false,
    "fpoMember" BOOLEAN NOT NULL DEFAULT false,
    "fpoId" TEXT,
    "photoUrl" TEXT,
    "profileCompletion" INTEGER NOT NULL DEFAULT 0,
    "registeredById" TEXT,
    "farmerMitraId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FarmerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerCrop" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "cropId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FarmerCrop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Benefit" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "description" TEXT NOT NULL,
    "descriptionHi" TEXT,
    "category" "BenefitCategory" NOT NULL,
    "benefitType" "BenefitType" NOT NULL DEFAULT 'SCHEME',
    "status" "BenefitStatus" NOT NULL DEFAULT 'DRAFT',
    "stateCode" TEXT,
    "districtCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "blockCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cropNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "farmingTypes" "FarmingType"[] DEFAULT ARRAY[]::"FarmingType"[],
    "irrigationTypes" "IrrigationType"[] DEFAULT ARRAY[]::"IrrigationType"[],
    "minLandArea" DOUBLE PRECISION,
    "maxLandArea" DOUBLE PRECISION,
    "landUnit" "LandUnit",
    "minAge" INTEGER,
    "maxAge" INTEGER,
    "requiresFpo" BOOLEAN NOT NULL DEFAULT false,
    "requiresOrganic" BOOLEAN NOT NULL DEFAULT false,
    "requiresTractor" BOOLEAN NOT NULL DEFAULT false,
    "incomeCriteria" TEXT,
    "requiredDocs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "officialUrl" TEXT,
    "applicationUrl" TEXT,
    "sourceName" TEXT NOT NULL,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Benefit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerBenefitMatch" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "benefitId" TEXT NOT NULL,
    "relevanceScore" DOUBLE PRECISION NOT NULL,
    "relevance" "MatchRelevance" NOT NULL,
    "matchReasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "eligibilityChecks" JSONB,
    "isViewed" BOOLEAN NOT NULL DEFAULT false,
    "isSaved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FarmerBenefitMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "type" "DocumentType" NOT NULL,
    "name" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "expiryDate" TIMESTAMP(3),
    "status" "DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "description" TEXT NOT NULL,
    "descriptionHi" TEXT,
    "source" TEXT,
    "actionUrl" TEXT,
    "benefitId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "sentVia" "NotificationChannel" NOT NULL DEFAULT 'IN_APP',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "whatsappEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT false,
    "newBenefits" BOOLEAN NOT NULL DEFAULT true,
    "deadlines" BOOLEAN NOT NULL DEFAULT true,
    "farmingAlerts" BOOLEAN NOT NULL DEFAULT true,
    "marketUpdates" BOOLEAN NOT NULL DEFAULT true,
    "documents" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerMitra" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "village" TEXT NOT NULL,
    "districtId" TEXT,
    "farmersRegistered" INTEGER NOT NULL DEFAULT 0,
    "activeFarmers" INTEGER NOT NULL DEFAULT 0,
    "successfulRegistrations" INTEGER NOT NULL DEFAULT 0,
    "lastActivityAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FarmerMitra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fpo" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT,
    "districtId" TEXT,
    "village" TEXT,
    "adminUserId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fpo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FpoMember" (
    "id" TEXT NOT NULL,
    "fpoId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FpoMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarmerIdSequence" (
    "id" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "FarmerIdSequence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_mobile_key" ON "User"("mobile");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_mobile_idx" ON "User"("mobile");

-- CreateIndex
CREATE INDEX "OtpSession_mobile_idx" ON "OtpSession"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "State_code_key" ON "State"("code");

-- CreateIndex
CREATE INDEX "District_stateId_idx" ON "District"("stateId");

-- CreateIndex
CREATE UNIQUE INDEX "District_stateId_code_key" ON "District"("stateId", "code");

-- CreateIndex
CREATE INDEX "Block_districtId_idx" ON "Block"("districtId");

-- CreateIndex
CREATE INDEX "Crop_name_idx" ON "Crop"("name");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerProfile_userId_key" ON "FarmerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerProfile_farmerId_key" ON "FarmerProfile"("farmerId");

-- CreateIndex
CREATE INDEX "FarmerProfile_farmerId_idx" ON "FarmerProfile"("farmerId");

-- CreateIndex
CREATE INDEX "FarmerProfile_districtId_idx" ON "FarmerProfile"("districtId");

-- CreateIndex
CREATE INDEX "FarmerProfile_blockId_idx" ON "FarmerProfile"("blockId");

-- CreateIndex
CREATE INDEX "FarmerProfile_fpoId_idx" ON "FarmerProfile"("fpoId");

-- CreateIndex
CREATE INDEX "FarmerProfile_farmerMitraId_idx" ON "FarmerProfile"("farmerMitraId");

-- CreateIndex
CREATE INDEX "FarmerCrop_farmerId_idx" ON "FarmerCrop"("farmerId");

-- CreateIndex
CREATE INDEX "FarmerCrop_cropId_idx" ON "FarmerCrop"("cropId");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerCrop_farmerId_cropId_key" ON "FarmerCrop"("farmerId", "cropId");

-- CreateIndex
CREATE INDEX "Benefit_status_idx" ON "Benefit"("status");

-- CreateIndex
CREATE INDEX "Benefit_category_idx" ON "Benefit"("category");

-- CreateIndex
CREATE INDEX "Benefit_endDate_idx" ON "Benefit"("endDate");

-- CreateIndex
CREATE INDEX "FarmerBenefitMatch_farmerId_idx" ON "FarmerBenefitMatch"("farmerId");

-- CreateIndex
CREATE INDEX "FarmerBenefitMatch_benefitId_idx" ON "FarmerBenefitMatch"("benefitId");

-- CreateIndex
CREATE INDEX "FarmerBenefitMatch_relevance_idx" ON "FarmerBenefitMatch"("relevance");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerBenefitMatch_farmerId_benefitId_key" ON "FarmerBenefitMatch"("farmerId", "benefitId");

-- CreateIndex
CREATE INDEX "Document_farmerId_idx" ON "Document"("farmerId");

-- CreateIndex
CREATE INDEX "Notification_userId_idx" ON "Notification"("userId");

-- CreateIndex
CREATE INDEX "Notification_isRead_idx" ON "Notification"("isRead");

-- CreateIndex
CREATE INDEX "Notification_category_idx" ON "Notification"("category");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerMitra_userId_key" ON "FarmerMitra"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Fpo_adminUserId_key" ON "Fpo"("adminUserId");

-- CreateIndex
CREATE INDEX "FpoMember_fpoId_idx" ON "FpoMember"("fpoId");

-- CreateIndex
CREATE INDEX "FpoMember_farmerId_idx" ON "FpoMember"("farmerId");

-- CreateIndex
CREATE UNIQUE INDEX "FpoMember_fpoId_farmerId_key" ON "FpoMember"("fpoId", "farmerId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_idx" ON "AuditLog"("entityType");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FarmerIdSequence_districtCode_key" ON "FarmerIdSequence"("districtCode");

-- AddForeignKey
ALTER TABLE "OtpSession" ADD CONSTRAINT "OtpSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "District" ADD CONSTRAINT "District_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "State"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerProfile" ADD CONSTRAINT "FarmerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerProfile" ADD CONSTRAINT "FarmerProfile_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerProfile" ADD CONSTRAINT "FarmerProfile_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerProfile" ADD CONSTRAINT "FarmerProfile_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "Fpo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerProfile" ADD CONSTRAINT "FarmerProfile_farmerMitraId_fkey" FOREIGN KEY ("farmerMitraId") REFERENCES "FarmerMitra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerCrop" ADD CONSTRAINT "FarmerCrop_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "FarmerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerCrop" ADD CONSTRAINT "FarmerCrop_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "Crop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerBenefitMatch" ADD CONSTRAINT "FarmerBenefitMatch_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "FarmerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerBenefitMatch" ADD CONSTRAINT "FarmerBenefitMatch_benefitId_fkey" FOREIGN KEY ("benefitId") REFERENCES "Benefit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "FarmerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FarmerMitra" ADD CONSTRAINT "FarmerMitra_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fpo" ADD CONSTRAINT "Fpo_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FpoMember" ADD CONSTRAINT "FpoMember_fpoId_fkey" FOREIGN KEY ("fpoId") REFERENCES "Fpo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FpoMember" ADD CONSTRAINT "FpoMember_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "FarmerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
