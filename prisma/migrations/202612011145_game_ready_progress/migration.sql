-- CreateTable
CREATE TABLE "UserGameReadyProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pickYourWord" TEXT NOT NULL DEFAULT '',
    "bestPitch" TEXT NOT NULL DEFAULT '',
    "daysDone" BOOLEAN[] DEFAULT ARRAY[]::BOOLEAN[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserGameReadyProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserGameReadyProgress_userId_key" ON "UserGameReadyProgress"("userId");

-- CreateIndex
CREATE INDEX "UserGameReadyProgress_userId_idx" ON "UserGameReadyProgress"("userId");

-- AddForeignKey
ALTER TABLE "UserGameReadyProgress" ADD CONSTRAINT "UserGameReadyProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
