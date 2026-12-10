-- privacy_redact inserts placeholder people from SQL: updated_at needs a database default.
ALTER TABLE "people" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;
