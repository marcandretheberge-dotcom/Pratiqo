-- Platform fields used by Yo's account checks. Supabase Auth supplies auth.users.
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timezone text,
  is_active boolean NOT NULL DEFAULT true,
  deactivated_at timestamptz,
  deleted_at timestamptz,
  anonymized_at timestamptz,
  deletion_requested_at timestamptz
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT ALL ON public.profiles TO service_role;
