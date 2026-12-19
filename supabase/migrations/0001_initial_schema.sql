-- KamaiSetu Initial Schema (Prompt 2)
-- All money values are stored as integer paise (1 INR = 100 paise).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. users (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. rider_profiles
CREATE TABLE IF NOT EXISTS public.rider_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Indore',
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rider_profiles_user_id ON public.rider_profiles(user_id);

CREATE TRIGGER trg_rider_profiles_updated_at
  BEFORE UPDATE ON public.rider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. vehicle_details
CREATE TABLE IF NOT EXISTS public.vehicle_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL DEFAULT 'petrol_bike'
    CHECK (vehicle_type IN ('petrol_bike', 'electric_scooter', 'electric_bike')),
  petrol_mileage_km_per_l NUMERIC(6,2) NOT NULL DEFAULT 45.00 CHECK (petrol_mileage_km_per_l > 0),
  petrol_price_paise_per_l INTEGER NOT NULL DEFAULT 10500 CHECK (petrol_price_paise_per_l >= 0),
  electricity_price_paise_per_kwh INTEGER NOT NULL DEFAULT 800 CHECK (electricity_price_paise_per_kwh >= 0),
  ev_efficiency_km_per_kwh NUMERIC(6,2) NOT NULL DEFAULT 30.00 CHECK (ev_efficiency_km_per_kwh > 0),
  daily_working_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00 CHECK (daily_working_hours >= 0 AND daily_working_hours <= 24),
  daily_km NUMERIC(6,2) NOT NULL DEFAULT 70.00 CHECK (daily_km >= 0),
  monthly_maintenance_paise INTEGER NOT NULL DEFAULT 130000 CHECK (monthly_maintenance_paise >= 0),
  monthly_mobile_data_paise INTEGER NOT NULL DEFAULT 26000 CHECK (monthly_mobile_data_paise >= 0),
  working_days_per_month INTEGER NOT NULL DEFAULT 26 CHECK (working_days_per_month >= 1 AND working_days_per_month <= 31),
  min_desired_hourly_paise INTEGER NOT NULL DEFAULT 10000 CHECK (min_desired_hourly_paise >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicle_details_user_id ON public.vehicle_details(user_id);

CREATE TRIGGER trg_vehicle_details_updated_at
  BEFORE UPDATE ON public.vehicle_details
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. platforms
CREATE TABLE IF NOT EXISTS public.platforms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. uploaded_screenshots (privacy-first: no unnecessary personal data stored)
CREATE TABLE IF NOT EXISTS public.uploaded_screenshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform_id UUID REFERENCES public.platforms(id) ON DELETE SET NULL,
  file_hash TEXT NOT NULL,
  image_hash TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  ocr_status TEXT NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'parsed', 'confirmed', 'deleted')),
  ocr_confidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  keep_image BOOLEAN NOT NULL DEFAULT FALSE,
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_screenshots_user_id ON public.uploaded_screenshots(user_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_screenshots_hashes ON public.uploaded_screenshots(user_id, file_hash, image_hash);

CREATE TRIGGER trg_uploaded_screenshots_updated_at
  BEFORE UPDATE ON public.uploaded_screenshots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. earnings_records
CREATE TABLE IF NOT EXISTS public.earnings_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform_id UUID NOT NULL REFERENCES public.platforms(id) ON DELETE RESTRICT,
  screenshot_id UUID REFERENCES public.uploaded_screenshots(id) ON DELETE SET NULL,
  record_date DATE NOT NULL,
  gross_paise INTEGER NOT NULL CHECK (gross_paise >= 0),
  incentives_paise INTEGER NOT NULL DEFAULT 0 CHECK (incentives_paise >= 0 AND incentives_paise <= gross_paise),
  bonuses_paise INTEGER NOT NULL DEFAULT 0 CHECK (bonuses_paise >= 0 AND bonuses_paise <= gross_paise),
  other_payout_paise INTEGER NOT NULL DEFAULT 0 CHECK (other_payout_paise >= 0),
  completed_orders INTEGER NOT NULL DEFAULT 0 CHECK (completed_orders >= 0),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('ocr', 'manual', 'edited')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_earnings_records_user_date ON public.earnings_records(user_id, record_date DESC);

CREATE TRIGGER trg_earnings_records_updated_at
  BEFORE UPDATE ON public.earnings_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. expense_records
CREATE TABLE IF NOT EXISTS public.expense_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expense_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('fuel', 'charging', 'maintenance', 'data', 'other')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  rate_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_records_user_date ON public.expense_records(user_id, expense_date DESC);

CREATE TRIGGER trg_expense_records_updated_at
  BEFORE UPDATE ON public.expense_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. working_sessions
CREATE TABLE IF NOT EXISTS public.working_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  online_minutes INTEGER NOT NULL CHECK (online_minutes >= 0 AND online_minutes <= 1440),
  active_minutes INTEGER NOT NULL DEFAULT 0 CHECK (active_minutes >= 0 AND active_minutes <= online_minutes),
  restaurant_wait_minutes INTEGER NOT NULL DEFAULT 0 CHECK (restaurant_wait_minutes >= 0),
  dark_store_wait_minutes INTEGER NOT NULL DEFAULT 0 CHECK (dark_store_wait_minutes >= 0),
  travel_without_order_minutes INTEGER NOT NULL DEFAULT 0 CHECK (travel_without_order_minutes >= 0),
  work_km NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (work_km >= 0),
  empty_return_km NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (empty_return_km >= 0 AND empty_return_km <= work_km),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_session_parts_within_online CHECK (
    active_minutes + restaurant_wait_minutes + dark_store_wait_minutes + travel_without_order_minutes <= online_minutes
  )
);

CREATE INDEX IF NOT EXISTS idx_working_sessions_user_date ON public.working_sessions(user_id, session_date DESC);

CREATE TRIGGER trg_working_sessions_updated_at
  BEFORE UPDATE ON public.working_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. delivery_orders (Order Check history)
CREATE TABLE IF NOT EXISTS public.delivery_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform_id UUID REFERENCES public.platforms(id) ON DELETE SET NULL,
  payout_paise INTEGER NOT NULL CHECK (payout_paise >= 0),
  pickup_km NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (pickup_km >= 0),
  delivery_km NUMERIC(6,2) NOT NULL CHECK (delivery_km >= 0),
  return_km NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (return_km >= 0),
  total_km NUMERIC(7,2) NOT NULL CHECK (total_km >= 0),
  delivery_minutes INTEGER NOT NULL DEFAULT 0 CHECK (delivery_minutes >= 0),
  return_minutes INTEGER NOT NULL DEFAULT 0 CHECK (return_minutes >= 0),
  extra_cost_paise INTEGER NOT NULL DEFAULT 0 CHECK (extra_cost_paise >= 0),
  operating_cost_paise INTEGER NOT NULL CHECK (operating_cost_paise >= 0),
  profit_paise INTEGER NOT NULL,
  hourly_profit_paise INTEGER,
  verdict TEXT NOT NULL CHECK (verdict IN ('green', 'yellow', 'red')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_orders_user_created ON public.delivery_orders(user_id, created_at DESC);

-- 10. location_zone_statistics (aggregate-only, no user_id)
CREATE TABLE IF NOT EXISTS public.location_zone_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city TEXT NOT NULL DEFAULT 'Indore',
  zone_code TEXT NOT NULL,
  zone_name TEXT NOT NULL,
  time_slot TEXT NOT NULL CHECK (time_slot IN ('morning', 'afternoon', 'evening', 'night')),
  platform_slug TEXT NOT NULL,
  vehicle_type TEXT NOT NULL DEFAULT 'petrol_bike',
  observation_count INTEGER NOT NULL DEFAULT 0 CHECK (observation_count >= 0),
  distinct_rider_count INTEGER NOT NULL DEFAULT 0 CHECK (distinct_rider_count >= 0),
  avg_net_hourly_paise INTEGER NOT NULL DEFAULT 0,
  avg_earnings_paise INTEGER NOT NULL DEFAULT 0,
  avg_distance_km NUMERIC(6,2) NOT NULL DEFAULT 0,
  avg_fuel_cost_paise INTEGER NOT NULL DEFAULT 0,
  avg_wait_minutes NUMERIC(6,2) NOT NULL DEFAULT 0,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (city, zone_code, time_slot, platform_slug, vehicle_type, is_simulated)
);

CREATE INDEX IF NOT EXISTS idx_zone_stats_lookup ON public.location_zone_statistics(city, time_slot, platform_slug);

-- 11. monthly_reports
CREATE TABLE IF NOT EXISTS public.monthly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  report_month TEXT NOT NULL CHECK (report_month ~ '^\d{4}-\d{2}$'),
  total_gross_paise INTEGER NOT NULL DEFAULT 0,
  total_expenses_paise INTEGER NOT NULL DEFAULT 0,
  operating_profit_paise INTEGER NOT NULL DEFAULT 0,
  net_hourly_paise INTEGER,
  includes_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monthly_reports_user_month ON public.monthly_reports(user_id, report_month DESC);

-- 12. user_preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  zone_contribution_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  keep_uploaded_images BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-provision public.users, rider_profiles, and user_preferences on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email)
  VALUES (NEW.id, COALESCE(NEW.email, ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.rider_profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''))
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
