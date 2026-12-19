-- KamaiSetu Row Level Security Policies (Prompt 2)
-- Each user can read and write ONLY their own data.

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_screenshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earnings_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.working_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_zone_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- users
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- rider_profiles
CREATE POLICY "rider_profiles_all_own" ON public.rider_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- vehicle_details
CREATE POLICY "vehicle_details_all_own" ON public.vehicle_details
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- uploaded_screenshots
CREATE POLICY "uploaded_screenshots_all_own" ON public.uploaded_screenshots
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- earnings_records
CREATE POLICY "earnings_records_all_own" ON public.earnings_records
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- expense_records
CREATE POLICY "expense_records_all_own" ON public.expense_records
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- working_sessions
CREATE POLICY "working_sessions_all_own" ON public.working_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- delivery_orders
CREATE POLICY "delivery_orders_all_own" ON public.delivery_orders
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- monthly_reports
CREATE POLICY "monthly_reports_all_own" ON public.monthly_reports
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- user_preferences
CREATE POLICY "user_preferences_all_own" ON public.user_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- platforms: public read-only catalog
CREATE POLICY "platforms_read_all" ON public.platforms
  FOR SELECT USING (TRUE);

-- location_zone_statistics: readable only as simulated or privacy-thresholded aggregates (>= 20 obs, >= 5 riders)
CREATE POLICY "zone_stats_read_aggregates_only" ON public.location_zone_statistics
  FOR SELECT USING (
    is_simulated = TRUE
    OR (observation_count >= 20 AND distinct_rider_count >= 5)
  );
