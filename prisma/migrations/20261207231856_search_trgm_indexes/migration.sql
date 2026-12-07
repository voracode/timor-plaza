-- Fuzzy search (/api/search) uses pg_trgm similarity + ILIKE.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "EventPromo_titleEn_trgm_idx" ON "EventPromo" USING GIN ("titleEn" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "JobVacancy_title_trgm_idx" ON "JobVacancy" USING GIN ("title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Tenant_name_trgm_idx" ON "Tenant" USING GIN ("name" gin_trgm_ops);
