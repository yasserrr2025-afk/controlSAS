-- Adds a separate visibility state for each exam date/period.
-- Existing rows remain visible because NULL is treated as legacy/published by the app.
ALTER TABLE public.exam_schedule
  ADD COLUMN IF NOT EXISTS distribution_status text;

ALTER TABLE public.exam_schedule
  DROP CONSTRAINT IF EXISTS exam_schedule_distribution_status_check;

ALTER TABLE public.exam_schedule
  ADD CONSTRAINT exam_schedule_distribution_status_check
  CHECK (distribution_status IS NULL OR distribution_status IN ('DRAFT', 'PUBLISHED', 'STOPPED'));

CREATE INDEX IF NOT EXISTS exam_schedule_distribution_slot_idx
  ON public.exam_schedule (exam_date, period, distribution_status);
