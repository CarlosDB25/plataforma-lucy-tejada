-- Datos de contacto del solicitante de hábeas data.
-- Permiten responder la solicitud y verificar la identidad del titular.
ALTER TABLE "data_subject_requests"
  ADD COLUMN "requesterEmail" TEXT,
  ADD COLUMN "requesterDocumentNumber" TEXT;
