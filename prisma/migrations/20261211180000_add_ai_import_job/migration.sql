-- CreateTable
CREATE TABLE "AiImportJob" (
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
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiImportJob_pkey" PRIMARY KEY ("id")
);
