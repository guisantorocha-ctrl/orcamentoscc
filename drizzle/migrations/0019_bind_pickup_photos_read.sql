DROP POLICY IF EXISTS pickup_photos_read ON storage.objects;
CREATE POLICY pickup_photos_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'pickup-photos' AND (storage.foldername(name))[1] IN (
  SELECT pr.id::text FROM public.pickup_requests pr
  WHERE pr.driver_id = (SELECT auth.uid()) OR pr.user_id = (SELECT auth.uid())
     OR (public.is_org_admin() AND public.same_org(pr.user_id))
));