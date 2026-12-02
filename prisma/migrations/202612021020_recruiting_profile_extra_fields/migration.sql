-- AlterTable
ALTER TABLE "RecruitingProfile" ADD COLUMN "bats" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "throws" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "highSchool" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "graduationCityState" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "currentTravelTeam" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "height" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "weightLbs" INTEGER;
ALTER TABLE "RecruitingProfile" ADD COLUMN "sixtyYardTime" DOUBLE PRECISION;
ALTER TABLE "RecruitingProfile" ADD COLUMN "exitVeloMph" DOUBLE PRECISION;
ALTER TABLE "RecruitingProfile" ADD COLUMN "infieldThrowVeloMph" DOUBLE PRECISION;
ALTER TABLE "RecruitingProfile" ADD COLUMN "outfieldThrowVeloMph" DOUBLE PRECISION;
ALTER TABLE "RecruitingProfile" ADD COLUMN "pitchingVeloMph" DOUBLE PRECISION;
ALTER TABLE "RecruitingProfile" ADD COLUMN "statesInterestedIn" TEXT;
ALTER TABLE "RecruitingProfile" ADD COLUMN "actSat" TEXT;

-- Remap legacy location preference values
UPDATE "RecruitingProfile"
SET "locationPreference" = 'DRIVING_DISTANCE'
WHERE "locationPreference" = 'CLOSE_TO_HOME';

UPDATE "RecruitingProfile"
SET "locationPreference" = 'ANYWHERE_FLYING'
WHERE "locationPreference" = 'ANYWHERE';
