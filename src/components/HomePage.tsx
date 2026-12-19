import { useState } from 'react';
import { Upload } from 'lucide-react';
import ImportModal from './ImportModal';
import PlanPreview from './PlanPreview';
import AccountPanel from './AccountPanel';
import type { PlanData } from '../types';

interface HomePageProps {
  page: 'home' | 'account';
  onNavigate: (page: 'home' | 'account') => void;
  recentProjects: PlanData[];
  onCreateProject: () => void;
  onOpenProject: (plan: PlanData) => void;
  onLogout: () => void;
  loggingOut: boolean;
  logoutError: string;
  onImportProject: (plan: PlanData) => void;
}

export default function HomePage({
  page,
  onNavigate,
  recentProjects,
  onCreateProject,
  onOpenProject,
  onLogout,
  loggingOut,
  logoutError,
  onImportProject,
}: HomePageProps) {
  const [supportSelected, setSupportSelected] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const activeNav = supportSelected ? 'Тех.поддержка' : page === 'account' ? 'Личный кабинет' : 'Главная';

  const navigate = (nextPage: HomePageProps['page']) => {
    setSupportSelected(false);
    onNavigate(nextPage);
  };

  return (
    <div className="w-screen min-h-screen bg-[#141414] overflow-y-auto relative">
      {/* Верхняя плашка */}
      <div
        className="sticky top-0 z-40 flex min-h-[60px] w-full flex-wrap items-center gap-3 border-b border-slate-800 px-6 py-3"
        style={{
          background: '#737676',
        }}
      >
        {/* Логотип */}
        <div className="text-white text-xl font-black uppercase tracking-wide" style={{ fontFamily: 'Inter, sans-serif' }}>
          ТВОЁ.ПРОСТРАНСТВО
        </div>

        {/* Навигация */}
        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:ml-auto" aria-label="Разделы">
          <button
            onClick={() => navigate('home')}
            aria-current={page === 'home' ? 'page' : undefined}
            className={`text-base transition-colors ${
              activeNav === 'Главная' ? 'text-white font-semibold' : 'text-slate-200 font-normal hover:text-white'
            }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            Главная
          </button>
          <button
            onClick={() => navigate('account')}
            aria-current={page === 'account' ? 'page' : undefined}
            className={`text-base transition-colors ${
              activeNav === 'Личный кабинет' ? 'text-white font-semibold' : 'text-slate-200 font-normal hover:text-white'
            }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            Личный кабинет
          </button>
          <button
            onClick={() => setSupportSelected(true)}
            className={`text-base transition-colors ${
              activeNav === 'Тех.поддержка' ? 'text-white font-semibold' : 'text-slate-200 font-normal hover:text-white'
            }`}
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            Тех.поддержка
          </button>
          <button
            onClick={onLogout}
            disabled={loggingOut}
            className="text-base text-slate-200 font-normal hover:text-white transition-colors"
            style={{ fontFamily: 'Inter, sans-serif' }}
          >
            {loggingOut ? 'Выходим…' : 'Выйти'}
          </button>
        </nav>
      </div>

      {/* Контент */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        {logoutError && <p role="alert" className="mb-5 text-sm text-amber-300">{logoutError}</p>}
        {page === 'account' ? (
          <AccountPanel projects={recentProjects} onOpenProject={onOpenProject} />
        ) : (
          <>
            {/* Новый проект */}
            <div className="mb-8">
              <h2 className="text-white text-3xl font-semibold mb-8" style={{ fontFamily: 'Inter, sans-serif' }}>
                Новый проект
              </h2>

              <div className="flex gap-7">
                {/* Кнопка создания */}
                <button
                  onClick={onCreateProject}
                  className="w-[126px] h-[129px] bg-[#1e1e1e] border-2 border-slate-700 rounded-2xl flex items-center justify-center hover:border-blue-500 hover:bg-[#252525] transition-all shadow-lg"
                >
                  <span
                    className="text-white text-8xl font-normal leading-none"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '100%',
                      height: '100%',
                    }}
                  >
                    +
                  </span>
                </button>

                {/* Кнопка импорта */}
                <button
                  onClick={() => setShowImportModal(true)}
                  className="w-[126px] h-[129px] bg-slate-800 border-2 border-slate-600 rounded-2xl flex flex-col items-center justify-center gap-2 hover:scale-105 hover:border-blue-500 transition-all shadow-lg"
                >
                  <Upload size={32} className="text-white" />
                  <span
                    className="text-white text-xs font-medium"
                    style={{ fontFamily: 'Inter, sans-serif' }}
                  >
                    Импорт
                  </span>
                </button>
              </div>
            </div>

            {/* Модалка импорта */}
            <ImportModal
              isOpen={showImportModal}
              onClose={() => setShowImportModal(false)}
              onImport={onImportProject}
            />

            {/* Недавние */}
            <div>
              <h2 className="text-white text-3xl font-semibold mb-8" style={{ fontFamily: 'Inter, sans-serif' }}>
                Недавние
              </h2>

              {/* Карточки проектов */}
              <div className="flex flex-wrap gap-7">
                {recentProjects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => onOpenProject(project)}
                    className="w-[273px] h-[270px] bg-[#1e1e1e] border border-slate-800 rounded-2xl overflow-hidden hover:border-blue-500 hover:bg-[#252525] transition-all shadow-lg text-left"
                  >
                    {/* Мини-макет */}
                    <div className="w-full h-[200px] bg-[#252525]">
                      <PlanPreview plan={project} className="w-full h-full p-4" decorative />
                    </div>
                    {/* Информация */}
                    <div className="p-4">
                      <div className="text-white text-sm font-semibold truncate" style={{ fontFamily: 'Inter, sans-serif' }}>
                        {project.name}
                      </div>
                      <div className="text-slate-400 text-xs mt-1" style={{ fontFamily: 'Inter, sans-serif' }}>
                        {new Date(project.updatedAt).toLocaleDateString('ru-RU')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
