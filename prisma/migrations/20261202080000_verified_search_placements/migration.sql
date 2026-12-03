BEGIN;
CREATE TABLE "PublicSearchSource" (
    "path" TEXT PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "checkedAt" TIMESTAMPTZ(6) NOT NULL,
    "pageHash" TEXT NOT NULL
);
CREATE TABLE "PublicSearchPlacement" (
    "locale" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "path" TEXT NOT NULL REFERENCES "PublicSearchSource"("path") ON DELETE CASCADE ON UPDATE CASCADE,
    "field" TEXT NOT NULL,
    PRIMARY KEY ("locale", "term", "path")
);
CREATE INDEX "PublicSearchPlacement_path_idx" ON "PublicSearchPlacement"("path");
COMMIT;
