-- CreateTable
CREATE TABLE "UserGameReadyGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByAdminEmail" TEXT NOT NULL,

    CONSTRAINT "UserGameReadyGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserGameReadyGrant_userId_key" ON "UserGameReadyGrant"("userId");

-- CreateIndex
CREATE INDEX "UserGameReadyGrant_userId_idx" ON "UserGameReadyGrant"("userId");

-- AddForeignKey
ALTER TABLE "UserGameReadyGrant" ADD CONSTRAINT "UserGameReadyGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;