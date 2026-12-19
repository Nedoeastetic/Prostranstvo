import { useState } from 'react';
import { Download, Pencil, UserRound } from 'lucide-react';
import { downloadPlanFile } from '../planFile';
import type { PlanData } from '../types';
import { useAppState } from '../store';
import { legacyWorkspace } from '../workspace';

const actionClass = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:border-blue-400 hover:bg-white/5';
const inputClass = 'min-w-0 rounded-lg border border-slate-700 bg-[#141414] px-3 py-2 text-sm text-white focus:border-blue-400 focus:outline-none';

interface AccountPanelProps {
  projects: PlanData[];
  onOpenProject: (plan: PlanData) => void;
}

export default function AccountPanel({ projects, onOpenProject }: AccountPanelProps) {
  const { state, dispatch, email, saveStatus, saveWorkspace, resolveConflict } = useAppState();
  const [profileName, setProfileName] = useState(state.profileName);
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null);
  const [legacy, setLegacy] = useState(legacyWorkspace);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold text-white">Личный кабинет</h1>

      <section className="rounded-2xl border border-slate-800 bg-[#1e1e1e] p-5 sm:p-6" aria-labelledby="profile-title">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/15 p-2 text-blue-300"><UserRound size={20} /></div>
          <div>
            <h2 id="profile-title" className="font-semibold text-white">Профиль</h2>
            <p className="text-sm text-slate-300">{email}</p>
          </div>
        </div>
        <form
          className="mt-5 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const name = profileName.trim();
            if (!name) return;
            dispatch({ type: 'SET_PROFILE_NAME', payload: name });
            setProfileName(name);
          }}
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-sm text-slate-300">
            Имя профиля
            <input className={inputClass} value={profileName} maxLength={80} onChange={(event) => setProfileName(event.target.value)} />
          </label>
          <button type="submit" className={actionClass} disabled={!profileName.trim() || profileName.trim() === state.profileName}>
            Сохранить имя
          </button>
        </form>
        {saveStatus === 'error' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-amber-300" role="alert">
            Не удалось сохранить изменения в аккаунте.
            <button type="button" className={actionClass} onClick={saveWorkspace}>Повторить</button>
          </div>
        )}
        {saveStatus === 'conflict' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-amber-300" role="alert">
            На другом устройстве появилась новая версия. Локальные правки можно сохранить отдельными копиями.
            <button type="button" className={actionClass} onClick={resolveConflict}>Объединить чертежи</button>
          </div>
        )}
        {saveStatus !== 'error' && saveStatus !== 'conflict' && (
          <p role="status" className="mt-4 text-sm text-slate-400">
            {saveStatus === 'saved' ? 'Сохранено в аккаунте' : 'Синхронизация чертежей…'}
          </p>
        )}
      </section>

      <section aria-labelledby="drawings-title">
        <h2 id="drawings-title" className="mb-4 text-xl font-semibold text-white">Мои чертежи</h2>
        {legacy && (
          <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-300">
            В этом браузере есть чертежи из предыдущей версии.
            <button type="button" className={actionClass} onClick={() => {
              dispatch({ type: 'IMPORT_LEGACY_WORKSPACE', payload: legacy });
              setLegacy(null);
            }}>Перенести в аккаунт</button>
          </div>
        )}
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-[#1e1e1e]">
          {projects.map((plan) => (
            <li key={plan.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                {draft?.id === plan.id ? (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!draft.name.trim()) return;
                      dispatch({ type: 'RENAME_PROJECT', id: plan.id, name: draft.name });
                      setDraft(null);
                    }}
                  >
                    <input
                      aria-label="Название чертежа"
                      className={`${inputClass} w-full sm:max-w-xs`}
                      value={draft.name}
                      maxLength={100}
                      autoFocus
                      onChange={(event) => setDraft({ id: plan.id, name: event.target.value })}
                    />
                    <button className={actionClass} type="submit" disabled={!draft.name.trim()}>Сохранить название</button>
                    <button className={actionClass} type="button" onClick={() => setDraft(null)}>Отмена</button>
                  </form>
                ) : (
                  <p className="break-words font-medium text-white">{plan.name}</p>
                )}
                <p className="mt-1 text-xs text-slate-400">
                  {plan.room.width} × {plan.room.height} м · {new Date(plan.updatedAt).toLocaleDateString('ru-RU')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={actionClass} onClick={() => onOpenProject(plan)}>Открыть</button>
                <button type="button" className={actionClass} onClick={() => setDraft({ id: plan.id, name: plan.name })}>
                  <Pencil size={14} /> Переименовать
                </button>
                <button type="button" className={actionClass} onClick={() => downloadPlanFile(plan)}>
                  <Download size={14} /> Скачать JSON
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
