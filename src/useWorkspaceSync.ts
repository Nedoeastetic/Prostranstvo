import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchWorkspace, RevisionConflict, sameWorkspace, saveDraft, withLocalCopies, writeWorkspace } from './workspace';
import type { WorkspaceData, WorkspaceVersion } from './workspace';

export type SaveStatus = 'pending' | 'saving' | 'saved' | 'error' | 'conflict';

interface SyncOptions {
  client: SupabaseClient;
  userId: string;
  namespace: string;
  remote: WorkspaceVersion;
  draft: WorkspaceVersion | null;
  data: WorkspaceData;
  onResolve: (workspace: WorkspaceData) => void;
}

export function useWorkspaceSync({ client, userId, namespace, remote, draft, data, onResolve }: SyncOptions) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('pending');
  const latest = useRef(data);
  const saved = useRef(remote);
  const baseRevision = useRef(draft ? draft.revision : remote.revision);
  const running = useRef<Promise<boolean> | null>(null);

  useLayoutEffect(() => {
    latest.current = data;
    if (!sameWorkspace(data, saved.current.data)) {
      saveDraft(namespace, { data, revision: baseRevision.current });
      setSaveStatus((status) => status === 'conflict' || status === 'saving' ? status : 'pending');
    }
  }, [data, namespace]);

  const saveWorkspace = useCallback(() => {
    if (running.current) return running.current;

    const sync = async () => {
      while (saved.current.revision === null || !sameWorkspace(latest.current, saved.current.data)) {
        const snapshot = latest.current;
        setSaveStatus('saving');

        try {
          let revision: number;
          try {
            revision = await writeWorkspace(client, userId, { data: snapshot, revision: baseRevision.current });
          } catch (error) {
            if (!(error instanceof RevisionConflict)) throw error;
            const current = await fetchWorkspace(client, userId);
            if (!current || current.revision === null || !sameWorkspace(current.data, snapshot)) throw error;
            revision = current.revision;
          }
          saved.current = { data: snapshot, revision };
          baseRevision.current = revision;
          saveDraft(namespace, { data: latest.current, revision });
        } catch (error) {
          if (error instanceof RevisionConflict) setSaveStatus('conflict');
          else {
            console.error('Workspace sync failed.', error);
            setSaveStatus('error');
          }
          return false;
        }
      }

      baseRevision.current = saved.current.revision;
      saveDraft(namespace, null);
      setSaveStatus('saved');
      return true;
    };

    running.current = sync().finally(() => { running.current = null; });
    return running.current;
  }, [client, namespace, userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void saveWorkspace(); }, 600);
    return () => window.clearTimeout(timer);
  }, [data, saveWorkspace]);

  const resolveConflict = async () => {
    if (running.current) return;
    setSaveStatus('saving');
    try {
      const current = await fetchWorkspace(client, userId);
      if (!current) throw new Error('Workspace version was not found.');
      const merged = withLocalCopies(current.data, latest.current);
      saved.current = current;
      baseRevision.current = current.revision;
      saveDraft(namespace, { data: merged, revision: current.revision });
      onResolve(merged);
    } catch (error) {
      console.error('Workspace conflict could not be resolved.', error);
      setSaveStatus('conflict');
    }
  };

  return { saveWorkspace, saveStatus, resolveConflict };
}
