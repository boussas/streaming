-- CreateTable
CREATE TABLE "LiveStream" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "scheduledFor" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "streamKey" TEXT,
    "hlsUrl" TEXT,
    "teacherId" TEXT NOT NULL,
    "courseId" TEXT,

    CONSTRAINT "LiveStream_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LiveStream_streamKey_key" ON "LiveStream"("streamKey");

-- CreateIndex
CREATE INDEX "LiveStream_teacherId_idx" ON "LiveStream"("teacherId");

-- CreateIndex
CREATE INDEX "LiveStream_status_idx" ON "LiveStream"("status");
