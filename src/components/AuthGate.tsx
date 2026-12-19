import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import LoginScreen from './LoginScreen';

interface AuthGateProps {
  client: SupabaseClient;
  children: (session: Session) => ReactNode;
}

export default function AuthGate({ client, children }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
    });

    async function initialize() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get('code');
      const hasAuthError = url.searchParams.has('error') || new URLSearchParams(url.hash.slice(1)).has('error');
      try {
        if (hasAuthError) throw new Error('Invalid auth link.');
        if (code) {
          const { error } = await client.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else {
          const { data, error } = await client.auth.getSession();
          if (error) throw error;
          if (active) setSession(data.session);
        }
      } catch {
        if (active) setNotice(code || hasAuthError
          ? 'Ссылка из письма недействительна или открыта в другом браузере. Запросите новую ссылку.'
          : 'Не удалось восстановить сеанс. Войдите снова.');
      } finally {
        if (code || hasAuthError) {
          for (const key of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(key);
          if (hasAuthError) url.hash = '';
          window.history.replaceState(null, '', url.href);
        }
        if (active) setLoading(false);
      }
    }

    void initialize();
    return () => { active = false; subscription.unsubscribe(); };
  }, [client]);

  if (loading) return <p role="status" className="p-8 text-slate-200">Проверяем вход…</p>;
  if (session && !recovery) return children(session);

  return (
    <LoginScreen
      client={client}
      recovery={recovery && Boolean(session)}
      initialNotice={notice}
      onRecoveryDone={() => setRecovery(false)}
      onCancelRecovery={async () => {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw error;
        setRecovery(false);
      }}
    />
  );
}
