import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { authClient } from '../authClient';
import type { AccountSession } from '../authClient';
import LoginScreen from './LoginScreen';

const linkParameters = ['reset', 'token', 'verified', 'error'];

function readAuthLink() {
  const search = new URLSearchParams(location.search);
  const error = search.has('error');
  return {
    resetToken: !error && search.get('reset') === '1' ? search.get('token') : null,
    notice: error ? 'Ссылка из письма недействительна или устарела. Запросите новую.' :
      search.get('verified') === '1' ? 'Почта подтверждена. Войдите в аккаунт.' : '',
  };
}

export default function AuthGate({ children }: { children: (session: AccountSession) => ReactNode }) {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [hasCheckedSession, setHasCheckedSession] = useState(false);
  const [link, setLink] = useState(readAuthLink);

  useEffect(() => {
    if (!isPending) setHasCheckedSession(true);
  }, [isPending]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!linkParameters.some((key) => url.searchParams.has(key))) return;
    linkParameters.forEach((key) => url.searchParams.delete(key));
    window.history.replaceState(window.history.state, '', url.href);
  }, []);

  if (link.resetToken) {
    return <LoginScreen key="reset" resetToken={link.resetToken} initialNotice="" onCloseReset={(notice) => {
      setLink({ resetToken: null, notice });
      void refetch();
    }} />;
  }
  if (isPending && !session && !hasCheckedSession) return <p role="status" className="p-8 text-slate-200">Проверяем вход…</p>;
  if (error && !session) {
    return (
      <main className="space-y-4 p-8 text-slate-200">
        <p role="alert">Не удалось связаться с сервером входа. Проверьте подключение и повторите попытку.</p>
        <button type="button" className="text-blue-300" onClick={() => void refetch()}>Повторить</button>
      </main>
    );
  }
  if (session) return children(session);

  return <LoginScreen key="login" initialNotice={link.notice} />;
}
