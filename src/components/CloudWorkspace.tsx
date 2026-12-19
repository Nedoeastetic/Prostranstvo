import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { AppProvider } from '../store';
import { workspaceNamespace } from '../supabase';
import { blankWorkspace, fetchWorkspace, readDraft } from '../workspace';
import type { WorkspaceVersion } from '../workspace';

interface CloudWorkspaceProps {
  client: SupabaseClient;
  user: User;
  children: ReactNode;
}

export default function CloudWorkspace({ client, user, children }: CloudWorkspaceProps) {
  const { id, email } = user;
  const name = typeof user.user_metadata.display_name === 'string'
    ? user.user_metadata.display_name : 'Пользователь';
  const namespace = workspaceNamespace(id);
  const [remote, setRemote] = useState<WorkspaceVersion>();
  const [draft] = useState(() => readDraft(namespace));
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    fetchWorkspace(client, id)
      .then((result) => {
        if (active) setRemote(result ?? { data: blankWorkspace(name), revision: null });
      })
      .catch(() => {
        if (active) setError('Не удалось открыть чертежи. Проверьте подключение и повторите попытку.');
      });
    return () => { active = false; };
  }, [client, id, name, attempt]);

  if (remote) {
    return <AppProvider client={client} userId={id} email={email ?? ''} namespace={namespace} remote={remote} draft={draft}>{children}</AppProvider>;
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-white">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <div className="flex gap-4">
            <button type="button" className="text-blue-300" onClick={() => setAttempt((value) => value + 1)}>Повторить</button>
            <button type="button" onClick={async () => {
              const { error } = await client.auth.signOut({ scope: 'local' });
              if (error) setError('Не удалось выйти из аккаунта. Повторите попытку.');
            }}>Выйти</button>
          </div>
        </>
      ) : <p role="status">Загружаем чертежи…</p>}
    </main>
  );
}
