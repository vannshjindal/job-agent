-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "profileId" INTEGER NOT NULL,
    "jobId" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "expiresAt" DATETIME NOT NULL,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApprovalRequest_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ApprovalRequest_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "profileId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AppSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "monthlyAiBudgetUsd" REAL NOT NULL DEFAULT 5,
    "maxOutputTokens" INTEGER NOT NULL DEFAULT 900,
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "discoverySchedule" TEXT NOT NULL DEFAULT '0 */12 * * *',
    "activeProfileId" INTEGER NOT NULL DEFAULT 1,
    "maxJobAgeHours" INTEGER NOT NULL DEFAULT 72,
    "autoAnalyze" BOOLEAN NOT NULL DEFAULT true,
    "autoRequestApproval" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_AppSettings" ("aiEnabled", "discoverySchedule", "id", "maxOutputTokens", "monthlyAiBudgetUsd") SELECT "aiEnabled", "discoverySchedule", "id", "maxOutputTokens", "monthlyAiBudgetUsd" FROM "AppSettings";
DROP TABLE "AppSettings";
ALTER TABLE "new_AppSettings" RENAME TO "AppSettings";
CREATE TABLE "new_Application" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jobId" INTEGER NOT NULL,
    "profileId" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_APPROVAL',
    "approvedAt" DATETIME,
    "appliedAt" DATETIME,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Application_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Application" ("appliedAt", "approvedAt", "id", "jobId", "notes", "status") SELECT "appliedAt", "approvedAt", "id", "jobId", "notes", "status" FROM "Application";
DROP TABLE "Application";
ALTER TABLE "new_Application" RENAME TO "Application";
CREATE UNIQUE INDEX "Application_jobId_profileId_key" ON "Application"("jobId", "profileId");
CREATE TABLE "new_EmailDraft" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jobId" INTEGER NOT NULL,
    "profileId" INTEGER NOT NULL DEFAULT 1,
    "recipient" TEXT NOT NULL DEFAULT '',
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "approvedAt" DATETIME,
    "sentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailDraft_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailDraft_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_EmailDraft" ("approvedAt", "body", "createdAt", "id", "jobId", "recipient", "sentAt", "subject") SELECT "approvedAt", "body", "createdAt", "id", "jobId", "recipient", "sentAt", "subject" FROM "EmailDraft";
DROP TABLE "EmailDraft";
ALTER TABLE "new_EmailDraft" RENAME TO "EmailDraft";
CREATE TABLE "new_JobMatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jobId" INTEGER NOT NULL,
    "profileId" INTEGER NOT NULL DEFAULT 1,
    "matchScore" INTEGER NOT NULL,
    "recommendation" TEXT NOT NULL,
    "matchingSkills" TEXT NOT NULL,
    "missingSkills" TEXT NOT NULL,
    "relevantExperience" TEXT NOT NULL,
    "concerns" TEXT NOT NULL,
    "reasoning" TEXT NOT NULL,
    "resumeKeywords" TEXT NOT NULL,
    "analysisHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobMatch_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "JobMatch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_JobMatch" ("analysisHash", "concerns", "createdAt", "id", "jobId", "matchScore", "matchingSkills", "missingSkills", "reasoning", "recommendation", "relevantExperience", "resumeKeywords") SELECT "analysisHash", "concerns", "createdAt", "id", "jobId", "matchScore", "matchingSkills", "missingSkills", "reasoning", "recommendation", "relevantExperience", "resumeKeywords" FROM "JobMatch";
DROP TABLE "JobMatch";
ALTER TABLE "new_JobMatch" RENAME TO "JobMatch";
CREATE UNIQUE INDEX "JobMatch_analysisHash_key" ON "JobMatch"("analysisHash");
CREATE INDEX "JobMatch_profileId_matchScore_idx" ON "JobMatch"("profileId", "matchScore");
CREATE UNIQUE INDEX "JobMatch_jobId_profileId_key" ON "JobMatch"("jobId", "profileId");
CREATE TABLE "new_JobPreferences" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "profileId" INTEGER NOT NULL,
    "roles" TEXT NOT NULL DEFAULT '',
    "companies" TEXT NOT NULL DEFAULT '',
    "industries" TEXT NOT NULL DEFAULT '',
    "locations" TEXT NOT NULL DEFAULT '',
    "workModes" TEXT NOT NULL DEFAULT 'Remote,Hybrid,Onsite',
    "minimumSalary" INTEGER,
    "desiredSkills" TEXT NOT NULL DEFAULT '',
    "minimumMatchScore" INTEGER NOT NULL DEFAULT 60,
    CONSTRAINT "JobPreferences_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_JobPreferences" ("companies", "desiredSkills", "id", "industries", "locations", "minimumMatchScore", "minimumSalary", "profileId", "roles", "workModes") SELECT "companies", "desiredSkills", "id", "industries", "locations", "minimumMatchScore", "minimumSalary", "profileId", "roles", "workModes" FROM "JobPreferences";
DROP TABLE "JobPreferences";
ALTER TABLE "new_JobPreferences" RENAME TO "JobPreferences";
CREATE UNIQUE INDEX "JobPreferences_profileId_key" ON "JobPreferences"("profileId");
CREATE TABLE "new_ResumeVersion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jobId" INTEGER NOT NULL,
    "profileId" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "changes" TEXT NOT NULL,
    "docxPath" TEXT NOT NULL,
    "pdfPath" TEXT NOT NULL,
    "approvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ResumeVersion_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ResumeVersion_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ResumeVersion" ("approvedAt", "changes", "content", "createdAt", "docxPath", "id", "jobId", "pdfPath", "version") SELECT "approvedAt", "changes", "content", "createdAt", "docxPath", "id", "jobId", "pdfPath", "version" FROM "ResumeVersion";
DROP TABLE "ResumeVersion";
ALTER TABLE "new_ResumeVersion" RENAME TO "ResumeVersion";
CREATE UNIQUE INDEX "ResumeVersion_jobId_profileId_version_key" ON "ResumeVersion"("jobId", "profileId", "version");
CREATE TABLE "new_UserProfile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fullName" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "linkedInUrl" TEXT NOT NULL DEFAULT '',
    "professionalSummary" TEXT NOT NULL DEFAULT '',
    "careerGoals" TEXT NOT NULL DEFAULT '',
    "currentLearning" TEXT NOT NULL DEFAULT '',
    "noticePeriod" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_UserProfile" ("careerGoals", "createdAt", "currentLearning", "email", "fullName", "id", "linkedInUrl", "location", "noticePeriod", "phone", "professionalSummary", "updatedAt") SELECT "careerGoals", "createdAt", "currentLearning", "email", "fullName", "id", "linkedInUrl", "location", "noticePeriod", "phone", "professionalSummary", "updatedAt" FROM "UserProfile";
DROP TABLE "UserProfile";
ALTER TABLE "new_UserProfile" RENAME TO "UserProfile";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalRequest_tokenHash_key" ON "ApprovalRequest"("tokenHash");

-- CreateIndex
CREATE INDEX "ApprovalRequest_profileId_status_idx" ON "ApprovalRequest"("profileId", "status");

-- CreateIndex
CREATE INDEX "Notification_profileId_readAt_idx" ON "Notification"("profileId", "readAt");
