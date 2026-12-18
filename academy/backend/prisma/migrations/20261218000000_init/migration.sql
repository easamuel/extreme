-- ExtremeSolutions Academy Initial PostgreSQL Migration

CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'ADMIN');
CREATE TYPE "Track" AS ENUM ('AI_SOFTWARE_DEVELOPMENT', 'PRODUCT_MANAGEMENT', 'NO_CODE_WEB_DEVELOPMENT', 'FRONTEND_WEB_DEVELOPMENT', 'BACKEND_WEB_DEVELOPMENT');
CREATE TYPE "EnrollmentStatus" AS ENUM ('PENDING_PAYMENT', 'ACTIVE', 'SUSPENDED', 'GRADUATED');
CREATE TYPE "TransactionStatus" AS ENUM ('INITIALIZED', 'PAID', 'FAILED');
CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'REVISION_REQUIRED', 'APPROVED');
CREATE TYPE "ExamAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED_TIMEOUT', 'TERMINATED_VIOLATION');
CREATE TYPE "AnnouncementPriority" AS ENUM ('NORMAL', 'URGENT');
CREATE TYPE "CommunicationChannel" AS ENUM ('EMAIL', 'WHATSAPP');

CREATE TABLE "cohorts" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "track" "Track" NOT NULL,
    "tuitionAmountNgn" INTEGER NOT NULL DEFAULT 150000,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "slackOrDiscordUrl" VARCHAR(512),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "cohorts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "fullName" VARCHAR(160) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phoneNumber" VARCHAR(32) NOT NULL,
    "whatsappNumber" VARCHAR(32) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "track" "Track" NOT NULL DEFAULT 'AI_SOFTWARE_DEVELOPMENT',
    "enrollmentStatus" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "cohortId" TEXT,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" VARCHAR(128) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedByTokenId" TEXT,
    "userAgent" VARCHAR(512),
    "ipAddress" VARCHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "paymentReference" VARCHAR(100) NOT NULL,
    "monnifyTransactionRef" VARCHAR(120),
    "amountPaid" INTEGER NOT NULL DEFAULT 0,
    "paymentMethod" VARCHAR(64),
    "status" "TransactionStatus" NOT NULL DEFAULT 'INITIALIZED',
    "rawWebhookPayload" JSONB,
    "adminAuditNote" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "modules" (
    "id" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "summary" TEXT NOT NULL,
    "zoomJoinUrl" VARCHAR(1024),
    "scheduledAt" TIMESTAMP(3),
    "replayVideoUrl" VARCHAR(1024),
    "slideResourceUrl" VARCHAR(1024),
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "instructions" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 100,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "submissions" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "repoUrl" VARCHAR(1024),
    "liveUrl" VARCHAR(1024),
    "documentUrl" VARCHAR(1024),
    "studentNotes" TEXT,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "score" INTEGER,
    "adminFeedback" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "assessments" (
    "id" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "passingScorePercent" INTEGER NOT NULL DEFAULT 70,
    "startWindow" TIMESTAMP(3) NOT NULL,
    "endWindow" TIMESTAMP(3) NOT NULL,
    "maxTabViolations" INTEGER NOT NULL DEFAULT 2,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "questions" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "codeSnippet" TEXT,
    "optionsJson" JSONB NOT NULL,
    "correctOptionIndex" INTEGER NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 1,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_attempts" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "status" "ExamAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "answersJson" JSONB NOT NULL DEFAULT '{}',
    "tabViolationCount" INTEGER NOT NULL DEFAULT 0,
    "violationLogsJson" JSONB NOT NULL DEFAULT '[]',
    "scorePercent" DOUBLE PRECISION,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "announcements" (
    "id" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "priority" "AnnouncementPriority" NOT NULL DEFAULT 'NORMAL',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "serialNumber" VARCHAR(64) NOT NULL,
    "capstoneTitle" VARCHAR(240) NOT NULL,
    "capstoneLiveUrl" VARCHAR(1024),
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "communication_logs" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "subject" VARCHAR(255),
    "messageBody" TEXT NOT NULL,
    "deliveryStatus" VARCHAR(64) NOT NULL DEFAULT 'DISPATCHED',
    "externalRef" VARCHAR(255),
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "communication_logs_pkey" PRIMARY KEY ("id")
);

-- Unique Constraints & Indexes
CREATE UNIQUE INDEX "cohorts_code_key" ON "cohorts"("code");
CREATE INDEX "cohorts_track_isActive_idx" ON "cohorts"("track", "isActive");

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_cohortId_idx" ON "users"("cohortId");
CREATE INDEX "users_enrollmentStatus_idx" ON "users"("enrollmentStatus");
CREATE INDEX "users_role_idx" ON "users"("role");
CREATE INDEX "users_lastLoginAt_idx" ON "users"("lastLoginAt");

CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");
CREATE INDEX "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");

CREATE UNIQUE INDEX "transactions_paymentReference_key" ON "transactions"("paymentReference");
CREATE UNIQUE INDEX "transactions_monnifyTransactionRef_key" ON "transactions"("monnifyTransactionRef");
CREATE INDEX "transactions_userId_status_idx" ON "transactions"("userId", "status");
CREATE INDEX "transactions_cohortId_status_idx" ON "transactions"("cohortId", "status");
CREATE INDEX "transactions_createdAt_idx" ON "transactions"("createdAt");

CREATE UNIQUE INDEX "modules_cohortId_weekNumber_key" ON "modules"("cohortId", "weekNumber");
CREATE INDEX "modules_cohortId_isPublished_idx" ON "modules"("cohortId", "isPublished");

CREATE INDEX "assignments_moduleId_idx" ON "assignments"("moduleId");
CREATE INDEX "assignments_deadline_idx" ON "assignments"("deadline");

CREATE UNIQUE INDEX "submissions_assignmentId_userId_key" ON "submissions"("assignmentId", "userId");
CREATE INDEX "submissions_userId_status_idx" ON "submissions"("userId", "status");
CREATE INDEX "submissions_status_idx" ON "submissions"("status");

CREATE INDEX "assessments_cohortId_isPublished_idx" ON "assessments"("cohortId", "isPublished");
CREATE INDEX "questions_assessmentId_orderIndex_idx" ON "questions"("assessmentId", "orderIndex");

CREATE UNIQUE INDEX "exam_attempts_assessmentId_userId_key" ON "exam_attempts"("assessmentId", "userId");
CREATE INDEX "exam_attempts_userId_status_idx" ON "exam_attempts"("userId", "status");
CREATE INDEX "exam_attempts_assessmentId_status_idx" ON "exam_attempts"("assessmentId", "status");

CREATE INDEX "announcements_cohortId_createdAt_idx" ON "announcements"("cohortId", "createdAt");

CREATE UNIQUE INDEX "certificates_serialNumber_key" ON "certificates"("serialNumber");
CREATE UNIQUE INDEX "certificates_userId_cohortId_key" ON "certificates"("userId", "cohortId");
CREATE INDEX "certificates_serialNumber_idx" ON "certificates"("serialNumber");

CREATE INDEX "communication_logs_studentId_sentAt_idx" ON "communication_logs"("studentId", "sentAt");
CREATE INDEX "communication_logs_adminId_sentAt_idx" ON "communication_logs"("adminId", "sentAt");

-- Foreign Keys
ALTER TABLE "users" ADD CONSTRAINT "users_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "modules" ADD CONSTRAINT "modules_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "questions" ADD CONSTRAINT "questions_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "cohorts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
