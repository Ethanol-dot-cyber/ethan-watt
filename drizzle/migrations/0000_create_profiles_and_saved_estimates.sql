CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.saved_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  procedure_label text NOT NULL,
  provider_name text NOT NULL,
  cost_low numeric NOT NULL,
  cost_high numeric NOT NULL,
  inputs jsonb NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_estimates_user_created_idx ON public.saved_estimates (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.saved_estimates TO authenticated;
GRANT ALL ON public.saved_estimates TO service_role;
ALTER TABLE public.saved_estimates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own estimates" ON public.saved_estimates FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own estimates" ON public.saved_estimates FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own estimates" ON public.saved_estimates FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_plan jsonb;
BEGIN
  v_name := NULLIF(trim(COALESCE(
    NEW.raw_user_meta_data->>'first_name',
    split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), ' ', 1)
  )), '');
  IF v_name IS NULL THEN
    v_name := initcap(split_part(split_part(COALESCE(NEW.email, 'there'), '@', 1), '.', 1));
  END IF;

  INSERT INTO public.profiles (id, first_name) VALUES (NEW.id, v_name)
  ON CONFLICT (id) DO NOTHING;

  v_plan := jsonb_build_object(
    'firstName', v_name, 'state', 'CA', 'planType', 'PPO', 'setting', 'outpatient', 'zip', '94107',
    'insurer', 'Blue Shield', 'deductible', 1500, 'deductibleMet', 1450, 'copay', 25,
    'coinsurancePct', 20, 'oopMax', 4000, 'oopMet', 1450
  );

  INSERT INTO public.saved_estimates (user_id, procedure_label, provider_name, cost_low, cost_high, inputs, is_demo, created_at) VALUES
    (NEW.id, 'MRI (knee)', 'Riverside Med Center', 175, 205,
      v_plan || jsonb_build_object('procedureId', 'mri', 'providerId', 'riverside'), true, now() - interval '2 days'),
    (NEW.id, 'Blood test', 'Metrohealth Clinic', 30, 70,
      v_plan || jsonb_build_object('procedureId', 'blood-test', 'providerId', 'metrohealth'), true, now() - interval '9 days'),
    (NEW.id, 'Physical therapy visit', 'City General Hospital', 86, 106,
      v_plan || jsonb_build_object('procedureId', 'pt-visit', 'providerId', 'city-general'), true, now() - interval '21 days');

  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();