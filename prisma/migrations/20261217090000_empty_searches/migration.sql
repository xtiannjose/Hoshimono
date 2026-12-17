-- Searches that found nothing (ADR 0024): words per Manila day, nothing about who.
CREATE TABLE "empty_searches" (
    "day" DATE NOT NULL,
    "words" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "empty_searches_pkey" PRIMARY KEY ("day","words")
);
