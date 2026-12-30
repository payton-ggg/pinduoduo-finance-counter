import { PrismaClient } from "@prisma/client";

const TENANT_DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS "Folder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "order" INTEGER NOT NULL DEFAULT 0,
    "allowedForSecondPassword" BOOLEAN NOT NULL DEFAULT false,
    "isPersonal" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Folder_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pinduoduoUrl" TEXT,
    "archive" INTEGER,
    "section" TEXT,
    "folderId" TEXT NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "Variant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "priceCNY" DOUBLE PRECISION NOT NULL,
    "priceInUA" DOUBLE PRECISION,
    "netPrice" DOUBLE PRECISION,
    "weight" DOUBLE PRECISION,
    "pddSearchQuery" TEXT,
    "sellsCount" INTEGER,
    "purchasedCount" INTEGER DEFAULT 0,
    "shippingUA" DOUBLE PRECISION,
    "managementUAH" DOUBLE PRECISION,
    "rateCNY" DOUBLE PRECISION,
    "rateUSD" DOUBLE PRECISION,
    "shippingType" TEXT,
    "customShippingRate" DOUBLE PRECISION,
    "commissionFlat" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isIncluded" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "Expense" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "Income" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Income_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "OlxAccount" (
    "id" TEXT NOT NULL,
    "olxUserId" TEXT,
    "accountName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "avatarUrl" TEXT,
    "clientId" TEXT,
    "clientSecret" TEXT,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OlxAccount_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "OlxThread" (
    "id" TEXT NOT NULL,
    "olxThreadId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "advertId" TEXT,
    "advertTitle" TEXT,
    "advertUrl" TEXT,
    "advertPrice" DOUBLE PRECISION,
    "advertImage" TEXT,
    "interlocutorId" TEXT,
    "interlocutorName" TEXT,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "lastMessageText" TEXT,
    "lastMessageAt" TIMESTAMP(3),
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "buyerNotes" TEXT,
    "linkedProductId" TEXT,
    "linkedVariantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OlxThread_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "OlxMessage" (
    "id" TEXT NOT NULL,
    "olxMessageId" TEXT,
    "threadId" TEXT NOT NULL,
    "senderId" TEXT,
    "senderName" TEXT,
    "isFromMe" BOOLEAN NOT NULL DEFAULT false,
    "text" TEXT NOT NULL,
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OlxMessage_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "CannedResponse" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT DEFAULT 'Общие',
    "text" TEXT NOT NULL,
    "shortcut" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CannedResponse_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "AppSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "geminiApiKey" TEXT,
    "geminiModel" TEXT,
    "ioNetApiKey" TEXT,
    "openaiApiKey" TEXT,
    "openrouterApiKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE TABLE IF NOT EXISTS "AiImportJob" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "folderId" TEXT NOT NULL,
    "instructions" TEXT,
    "shippingChoice" TEXT NOT NULL DEFAULT 'auto',
    "weightBufferGrams" INTEGER NOT NULL DEFAULT 100,
    "markup" DOUBLE PRECISION NOT NULL DEFAULT 1.8,
    "autoCrop" BOOLEAN NOT NULL DEFAULT true,
    "inputImages" JSONB NOT NULL,
    "totalImages" INTEGER NOT NULL DEFAULT 0,
    "createdCount" INTEGER NOT NULL DEFAULT 0,
    "createdProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "provider" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiImportJob_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "OlxThread_accountId_olxThreadId_key" ON "OlxThread"("accountId", "olxThreadId");`,
  `CREATE INDEX IF NOT EXISTS "OlxMessage_threadId_sentAt_idx" ON "OlxMessage"("threadId", "sentAt");`,
  `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "section" TEXT;`,
  `DO $$ BEGIN ALTER TABLE "Product" ADD CONSTRAINT "Product_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "Variant" ADD CONSTRAINT "Variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "Expense" ADD CONSTRAINT "Expense_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "Income" ADD CONSTRAINT "Income_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "OlxThread" ADD CONSTRAINT "OlxThread_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "OlxAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "OlxThread" ADD CONSTRAINT "OlxThread_linkedProductId_fkey" FOREIGN KEY ("linkedProductId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "OlxThread" ADD CONSTRAINT "OlxThread_linkedVariantId_fkey" FOREIGN KEY ("linkedVariantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `DO $$ BEGIN ALTER TABLE "OlxMessage" ADD CONSTRAINT "OlxMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "OlxThread"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
];

export async function initializeTenantDatabase(databaseUrl: string): Promise<void> {
  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });

  try {
    await client.$connect();
    for (const stmt of TENANT_DDL_STATEMENTS) {
      await client.$executeRawUnsafe(stmt);
    }

    // Create default starter folder if empty
    const folderCount = await client.folder.count();
    if (folderCount === 0) {
      await client.folder.create({
        data: { name: "Основная", order: 0, allowedForSecondPassword: false },
      });
    }
  } finally {
    await client.$disconnect().catch(() => {});
  }
}
