-- Live Support Chat (Grok AI + Admin Live Takeover)
CREATE TYPE "ChatSessionStatus" AS ENUM ('AI_ACTIVE', 'ADMIN_REQUESTED', 'ADMIN_JOINED', 'CLOSED');
CREATE TYPE "ChatSenderType" AS ENUM ('USER', 'AI', 'ADMIN', 'SYSTEM');

CREATE TABLE "chat_sessions" (
    "id" TEXT NOT NULL,
    "visitorToken" VARCHAR(128) NOT NULL,
    "userId" TEXT,
    "visitorName" VARCHAR(160),
    "visitorEmail" VARCHAR(255),
    "status" "ChatSessionStatus" NOT NULL DEFAULT 'AI_ACTIVE',
    "adminJoinedBy" TEXT,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "senderType" "ChatSenderType" NOT NULL,
    "senderName" VARCHAR(120) NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "chat_sessions_visitorToken_key" ON "chat_sessions"("visitorToken");
CREATE INDEX "chat_sessions_status_lastMessageAt_idx" ON "chat_sessions"("status", "lastMessageAt");
CREATE INDEX "chat_sessions_lastMessageAt_idx" ON "chat_sessions"("lastMessageAt");
CREATE INDEX "chat_messages_sessionId_createdAt_idx" ON "chat_messages"("sessionId", "createdAt");

ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_adminJoinedBy_fkey" FOREIGN KEY ("adminJoinedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "chat_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
