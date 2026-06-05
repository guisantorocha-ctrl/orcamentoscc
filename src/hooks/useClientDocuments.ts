import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ClientDocument, ClientDocType, ClientAnalysisEntry, ClientAnalysisStatus } from '@/types/equipment';
import { useAuth } from './useAuth';

const BUCKET = 'client-documents';

function rowToDoc(row: any): ClientDocument {
  return {
    id: row.id,
    clientId: row.client_id,
    docType: row.doc_type as ClientDocType,
    fileName: row.file_name,
    storagePath: row.storage_path,
    fileSize: row.file_size ?? undefined,
    mimeType: row.mime_type ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

function rowToHistory(row: any): ClientAnalysisEntry {
  return {
    id: row.id,
    clientId: row.client_id,
    previousStatus: (row.previous_status as ClientAnalysisStatus) ?? null,
    newStatus: row.new_status as ClientAnalysisStatus,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

export function useClientDocuments(clientId: string | null) {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<ClientDocument[]>([]);
  const [history, setHistory] = useState<ClientAnalysisEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!clientId || !user) {
      setDocuments([]); setHistory([]);
      return;
    }
    setLoading(true);
    try {
      const [docsRes, histRes] = await Promise.all([
        supabase.from('client_documents').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
        supabase.from('client_analysis_history').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
      ]);
      if (docsRes.data) setDocuments(docsRes.data.map(rowToDoc));
      if (histRes.data) setHistory(histRes.data.map(rowToHistory));
    } finally {
      setLoading(false);
    }
  }, [clientId, user]);

  useEffect(() => { load(); }, [load]);

  const uploadDocument = useCallback(async (
    file: File,
    docType: ClientDocType,
    notes?: string,
  ) => {
    if (!clientId || !user) return null;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${user.id}/${clientId}/${Date.now()}_${safeName}`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (upErr) {
      console.error('Upload error:', upErr);
      return null;
    }
    const payload: any = {
      client_id: clientId,
      user_id: user.id,
      doc_type: docType,
      file_name: file.name,
      storage_path: path,
      file_size: file.size,
      mime_type: file.type,
      notes: notes ?? null,
    };
    const { data, error } = await supabase
      .from('client_documents')
      .insert([payload] as any)
      .select()
      .single();
    if (error) {
      console.error('DB insert doc error:', error);
      return null;
    }
    const doc = rowToDoc(data);
    setDocuments(prev => [doc, ...prev]);
    return doc;
  }, [clientId, user]);

  const deleteDocument = useCallback(async (doc: ClientDocument) => {
    await supabase.storage.from(BUCKET).remove([doc.storagePath]);
    const { error } = await supabase.from('client_documents').delete().eq('id', doc.id);
    if (error) {
      console.error('Delete doc error:', error);
      return;
    }
    setDocuments(prev => prev.filter(d => d.id !== doc.id));
  }, []);

  const getDocumentUrl = useCallback(async (doc: ClientDocument) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(doc.storagePath, 60 * 10);
    if (error || !data) return null;
    return data.signedUrl;
  }, []);

  return { documents, history, loading, uploadDocument, deleteDocument, getDocumentUrl, refresh: load };
}
