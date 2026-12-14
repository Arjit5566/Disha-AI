-- Add application_status tracking to saved_jobs for Trending Jobs & Career Explorer
ALTER TABLE public.saved_jobs
ADD COLUMN IF NOT EXISTS application_status TEXT NOT NULL DEFAULT 'Saved';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'saved_jobs'
      AND policyname = 'Saved jobs owner update'
  ) THEN
    CREATE POLICY "Saved jobs owner update"
      ON public.saved_jobs
      FOR UPDATE
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
