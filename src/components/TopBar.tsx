import { useRef, useState } from 'react';
import { useAppState } from '../store';
import { downloadPlanFile, readPlanFile } from '../planFile';
import type { PlanData } from '../types';
import {
  MousePointer2,
  Upload,
  Download,
  Box,
  Layers,
  BarChart3,
  ShieldCheck,
  Brain,
  Save,
  Home,
  UserRound,
} from 'lucide-react';

export default function TopBar({ onImportProject }: { onImportProject: (plan: PlanData) => void }) {
  const { state, dispatch, saveWorkspace, saveStatus, assistantHistoryKey } = useAppState();
  const { activeTab, currentPlan } = state;
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);

  const handleLoad = async (file: File) => {
    setFileError('');
    setLoadingFile(true);
    try {
      onImportProject(await readPlanFile(file));
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Не удалось загрузить чертёж.');
    } finally {
      setLoadingFile(false);
    }
  };

  const handleReset = () => {
    if (
      !window.confirm(
        '⚠️ Это удалит все текущие изменения, вернёт чистый чертёж и очистит чат ИИ-ассистента. Продолжить?',
      )
    ) {
      return;
    }

    try { localStorage.removeItem(assistantHistoryKey); } catch { /* Storage may be disabled. */ }
    dispatch({ type: 'RESET_TO_DEMO' });
  };

  const tabs = [
    { id: 'editor' as const, label: 'Редактор', icon: MousePointer2 },
    { id: 'inventory' as const, label: 'Инвентаризация', icon: BarChart3 },
    { id: 'validation' as const, label: 'Проверка', icon: ShieldCheck },
    { id: 'ai' as const, label: 'ИИ-ассистент', icon: Brain },
    { id: '3d' as const, label: '3D-вид', icon: Box },
  ];

  return (
    <header className="shrink-0 border-b border-slate-700">
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 bg-[#737676] px-4 py-1.5">
        {/* Logo */}
        <div className="flex items-center gap-2.5 mr-4">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
            <Layers size={16} className="text-white" />
          </div>
        </div>

        {/* Tabs */}
        <nav className="flex flex-wrap items-center gap-1" aria-label="Режимы работы">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => dispatch({ type: 'SET_TAB', payload: tab.id })}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-white/20 text-white shadow-sm'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={saveWorkspace}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white hover:bg-white/10 transition-colors"
            title="Сохранить чертёж в аккаунте"
          >
            <Save size={14} />
            Сохранить
          </button>
          <button
            onClick={() => downloadPlanFile(currentPlan)}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <Download size={14} />
            Скачать JSON
          </button>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={loadingFile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white hover:bg-white/10 transition-colors"
            title="Загрузить чертёж как отдельный проект"
          >
            <Upload size={14} />
            {loadingFile ? 'Загрузка…' : 'Загрузить JSON'}
          </button>
          <input
            type="file"
            ref={fileInput}
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void handleLoad(file);
            }}
          />

          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-300 border border-red-900/50 hover:bg-red-950/40 transition-colors"
            title="Сбросить чертёж и чат ИИ-ассистента"
          >
            🗑 Сбросить
          </button>

          <div className="w-px h-6 bg-white/20 mx-1" />
          <button
            onClick={() => dispatch({ type: 'SET_PAGE', payload: 'home' })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white hover:bg-white/10 transition-colors"
            title="На главную"
          >
            <Home size={14} />
            Главная
          </button>
          <button
            onClick={() => dispatch({ type: 'SET_PAGE', payload: 'account' })}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <UserRound size={14} />
            Личный кабинет
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-[#1e1e1e] px-4 py-1.5 text-xs">
        <span className="min-w-0 truncate text-slate-200">{currentPlan.name}</span>
        <span role="status" className={saveStatus === 'error' || saveStatus === 'conflict' ? 'text-amber-300' : 'text-slate-300'}>
          {saveStatus === 'saved' && 'Сохранено в аккаунте'}
          {(saveStatus === 'pending' || saveStatus === 'saving') && 'Синхронизация…'}
          {saveStatus === 'error' && 'Не удалось сохранить в аккаунте. Повторите попытку или скачайте JSON.'}
          {saveStatus === 'conflict' && 'В аккаунте есть новая версия. Откройте личный кабинет, чтобы объединить чертежи.'}
        </span>
        {fileError && <p role="alert" className="w-full text-amber-300">{fileError}</p>}
      </div>
    </header>
  );
}
