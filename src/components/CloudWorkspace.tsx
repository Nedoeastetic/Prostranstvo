import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppProvider } from '../store';
import { authClient, workspaceNamespace } from '../authClient';
import type { AccountSession } from '../authClient';
import { blankWorkspace, fetchWorkspace, readDraft } from '../workspace';
import type { WorkspaceVersion } from '../workspace';

interface CloudWorkspaceProps {
  user: AccountSession['user'];
  children: ReactNode;
}

export default function CloudWorkspace({ user, children }: CloudWorkspaceProps) {
  const { id, email } = user;
  const name = user.name.trim().slice(0, 80) || 'Пользователь';
  const namespace = workspaceNamespace(id);
  const [remote, setRemote] = useState<WorkspaceVersion>();
  const [draft] = useState(() => readDraft(namespace));
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    fetchWorkspace(id)
      .then((result) => {
        if (active) setRemote(result ?? { data: blankWorkspace(name), revision: null });
      })
      .catch(() => {
        if (active) setError('Не удалось открыть чертежи. Проверьте подключение и повторите попытку.');
      });
    return () => { active = false; };
  }, [id, name, attempt]);

  if (remote) {
    return <AppProvider userId={id} email={email} namespace={namespace} remote={remote} draft={draft}>{children}</AppProvider>;
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-white">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <div className="flex gap-4">
            <button type="button" className="text-blue-300" onClick={() => setAttempt((value) => value + 1)}>Повторить</button>
            <button type="button" onClick={async () => {
              const { error } = await authClient.signOut();
              if (error) setError('Не удалось выйти из аккаунта. Повторите попытку.');
            }}>Выйти</button>
          </div>
        </>
      ) : <p role="status">Загружаем чертежи…</p>}
    </main>
  );
}
