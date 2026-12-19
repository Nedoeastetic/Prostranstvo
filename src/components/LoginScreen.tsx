import { useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

const titles: Record<Mode, string> = {
  login: 'Вход', register: 'Регистрация', forgot: 'Восстановление пароля', reset: 'Новый пароль',
};
const actions: Record<Mode, string> = {
  login: 'Войти', register: 'Зарегистрироваться', forgot: 'Отправить письмо', reset: 'Сохранить пароль',
};
const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 focus:border-blue-600 focus:outline-none';

interface LoginScreenProps {
  client: SupabaseClient;
  recovery: boolean;
  initialNotice: string;
  onRecoveryDone: () => void;
  onCancelRecovery: () => Promise<void>;
}

function errorText(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials': return 'Проверьте почту и пароль.';
    case 'email_not_confirmed': return 'Сначала подтвердите адрес почты по ссылке из письма.';
    case 'weak_password': return 'Этот пароль не подходит. Выберите более длинный и сложный пароль.';
    case 'same_password': return 'Новый пароль должен отличаться от предыдущего.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Слишком много попыток. Попробуйте через несколько минут.';
    default: return 'Запрос не выполнен. Проверьте подключение и повторите попытку.';
  }
}

export default function LoginScreen({ client, recovery, initialNotice, onRecoveryDone, onCancelRecovery }: LoginScreenProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState(initialNotice);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const view = recovery ? 'reset' : mode;
  const newPassword = view === 'register' || view === 'reset';

  function navigate(next: Mode, message = '') {
    setMode(next);
    setPassword('');
    setConfirmation('');
    setNotice(message);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    if (newPassword && password !== confirmation) {
      setError('Пароли не совпадают.');
      return;
    }
    if (view === 'register' && !name.trim()) {
      setError('Введите имя.');
      return;
    }

    const address = email.trim();
    const redirectTo = new URL(window.location.pathname, window.location.origin).href;
    setBusy(true);
    try {
      if (view === 'login') {
        const { error } = await client.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
      } else if (view === 'register') {
        const { data, error } = await client.auth.signUp({
          email: address, password,
          options: { emailRedirectTo: redirectTo, data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) navigate('login', 'Проверьте почту. Для подтверждения откройте ссылку из письма в этом же браузере.');
      } else if (view === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(address, { redirectTo });
        if (error) throw error;
        navigate('login', 'Если аккаунт существует, придёт письмо. Откройте ссылку в этом же браузере.');
      } else {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        onRecoveryDone();
      }
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#141414] px-5 py-12 sm:px-12 sm:py-20">
      <p className="mb-6 text-4xl font-light text-white" style={{ fontFamily: 'Playfair Display, serif' }}>Твоё.Пространство</p>
      <section className="w-full max-w-lg rounded-2xl bg-white p-6 text-slate-900 shadow-xl sm:p-9" aria-labelledby="auth-title">
        <h1 id="auth-title" className="mb-5 text-3xl font-semibold text-[#0052CC]">{titles[view]}</h1>
        <form className="space-y-4" onSubmit={submit}>
          {view === 'register' && (
            <label className="block text-sm font-medium">Имя
              <input autoComplete="name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
            </label>
          )}
          {!recovery && (
            <label className="block text-sm font-medium">Электронная почта
              <input type="email" autoComplete="username" className={fieldClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
          )}
          {view !== 'forgot' && (
            <label className="block text-sm font-medium">{view === 'reset' ? 'Новый пароль' : 'Пароль'}
              <input type="password" autoComplete={newPassword ? 'new-password' : 'current-password'} className={fieldClass}
                value={password} onChange={(e) => setPassword(e.target.value)} minLength={newPassword ? 8 : undefined} required />
              {newPassword && <span className="mt-1 block text-xs text-slate-600">Минимум 8 символов</span>}
            </label>
          )}
          {newPassword && (
            <label className="block text-sm font-medium">Повторите пароль
              <input type="password" autoComplete="new-password" className={fieldClass} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}
          <button type="submit" disabled={busy} className="rounded-lg bg-[#0052CC] px-4 py-2 text-white hover:bg-blue-800 disabled:opacity-60">
            {busy ? 'Подождите…' : actions[view]}
          </button>
        </form>
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-medium text-[#0052CC]">
          {view === 'login' ? (
            <>
              <button type="button" disabled={busy} onClick={() => navigate('register')}>Создать аккаунт</button>
              <button type="button" disabled={busy} onClick={() => navigate('forgot')}>Забыли пароль?</button>
            </>
          ) : recovery ? (
            <button type="button" disabled={busy} onClick={async () => {
              try { await onCancelRecovery(); } catch { setError('Не удалось выйти из аккаунта. Повторите попытку.'); }
            }}>Отменить и выйти</button>
          ) : (
            <button type="button" disabled={busy} onClick={() => navigate('login')}>Вернуться ко входу</button>
          )}
        </div>
      </section>
    </main>
  );
}
