DROP POLICY IF EXISTS "psettings_read" ON public.platform_settings;
CREATE POLICY "psettings_read" ON public.platform_settings FOR SELECT TO authenticated
USING ((select public.my_org_id()) IS NOT NULL OR (select public.is_platform_admin()));