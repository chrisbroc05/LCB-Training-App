-- AlterTable
ALTER TABLE "SwingAnalysisSubmission" ADD COLUMN "reportFollowupEmailSentAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "SwingAnalysisSubmission_reportFollowupEmailSentAt_respondedAt_idx" ON "SwingAnalysisSubmission"("reportFollowupEmailSentAt", "respondedAt");
