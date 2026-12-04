-- AlterTable
ALTER TABLE "SwingAnalysisSubmission" ADD COLUMN "hiddenFromQueue" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "SwingAnalysisSubmission_hiddenFromQueue_createdAt_idx" ON "SwingAnalysisSubmission"("hiddenFromQueue", "createdAt");
