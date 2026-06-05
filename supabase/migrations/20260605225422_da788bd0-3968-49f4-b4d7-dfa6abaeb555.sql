
-- Files stored as: {user_id}/{client_id}/{filename}
CREATE POLICY "Users read own client documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'client-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own client documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'client-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users update own client documents"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'client-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own client documents"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'client-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
