import { useState } from 'react';
import { useAppState } from './store';
import AuthGate from './components/AuthGate';
import CloudWorkspace from './components/CloudWorkspace';
import HomePage from './components/HomePage';
import TopBar from './components/TopBar';
import Editor2D from './components/Editor2D';
import Sidebar from './components/Sidebar';
import InventoryPanel from './components/InventoryPanel';
import ValidationPanel from './components/ValidationPanel';
import AIAssistant from './components/AIAssistant';
import View3D from './components/View3D';
import { v4 as uuid } from 'uuid';
import type { PlanData } from './types';
import { authClient } from './authClient';

function AppContent() {
  const { state, dispatch, saveWorkspace } = useAppState();
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    if (loggingOut) return;
    setLogoutError('');
    setLoggingOut(true);
    try {
      if (!await saveWorkspace()) {
        setLogoutError('Есть изменения, которые ещё не сохранились. Проверьте статус сохранения в личном кабинете.');
        return;
      }
      const { error } = await authClient.signOut();
      if (error) throw error;
    } catch {
      setLogoutError('Не удалось выйти из аккаунта. Повторите попытку.');
    } finally {
      setLoggingOut(false);
    }
  }

  const importProject = (plan: PlanData) => {
    const now = new Date().toISOString();
    dispatch({
      type: 'OPEN_PROJECT',
      payload: { ...plan, id: uuid(), name: `${plan.name} (Копия)`, createdAt: now, updatedAt: now },
    });
  };

  // Главная страница
  if (state.currentPage === 'home' || state.currentPage === 'account') {
    const recentProjects = [state.currentPlan, ...state.otherPlans].sort((a, b) =>
      (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''),
    );

    return (
      <HomePage
        page={state.currentPage}
        onNavigate={(page) => dispatch({ type: 'SET_PAGE', payload: page })}
        recentProjects={recentProjects}
        onCreateProject={() => dispatch({ type: 'CREATE_NEW_PLAN' })}
        onOpenProject={(plan) => dispatch({ type: 'OPEN_PROJECT', payload: plan })}
        onImportProject={importProject}
        onLogout={logout}
        loggingOut={loggingOut}
        logoutError={logoutError}
      />
    );
  }

  // Редактор
  return (
    <div className="h-screen w-screen flex flex-col bg-[#141414] overflow-hidden">
      <TopBar onImportProject={importProject} />
      <div className="flex-1 flex overflow-hidden">
        {state.activeTab === 'editor' && (
          <>
            <div className="flex-1 relative">
              <Editor2D />
            </div>
            <Sidebar />
          </>
        )}
        {state.activeTab === 'inventory' && <InventoryPanel />}
        {state.activeTab === 'validation' && <ValidationPanel />}
        {state.activeTab === 'ai' && <AIAssistant />}
        {state.activeTab === '3d' && <View3D />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      {(session) => (
        <CloudWorkspace key={session.user.id} user={session.user}>
          <AppContent />
        </CloudWorkspace>
      )}
    </AuthGate>
  );
}
