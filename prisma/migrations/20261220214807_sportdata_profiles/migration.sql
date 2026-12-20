-- CreateTable
CREATE TABLE "sportdata_profiles" (
    "id" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "gender" "Gender",
    "sportdataIds" TEXT[],
    "results" JSONB NOT NULL,
    "athleteId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sportdata_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sportdata_profiles_nameKey_key" ON "sportdata_profiles"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "sportdata_profiles_athleteId_key" ON "sportdata_profiles"("athleteId");

-- AddForeignKey
ALTER TABLE "sportdata_profiles" ADD CONSTRAINT "sportdata_profiles_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "athletes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
