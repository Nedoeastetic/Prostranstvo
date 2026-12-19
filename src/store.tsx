import React, { createContext, useContext, useReducer, ReactNode, useMemo } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PlanData, EquipmentObject, FunctionalZone, ValidationResult, AIRecommendation, CustomObjectType } from './types';
import { demoPlan } from './data/demoPlan';
import { demoProjects } from './data/demoProjects';
import { v4 as uuidv4 } from 'uuid';
import { useWorkspaceSync } from './useWorkspaceSync';
import type { SaveStatus } from './useWorkspaceSync';
import { withLocalCopies } from './workspace';
import type { WorkspaceData, WorkspaceVersion } from './workspace';

const EMPTY_HIGHLIGHTS = {
  zones: [] as string[],
  objects: [] as string[],
  type: 'info' as const,
};

function includeDemoProjects(currentPlan: PlanData, otherPlans: PlanData[]): PlanData[] {
  const knownIds = new Set([currentPlan.id, ...otherPlans.map((plan) => plan.id)]);
  return [...otherPlans, ...demoProjects.filter((plan) => !knownIds.has(plan.id))];
}

interface AppState {
  currentPage: 'home' | 'account' | 'editor';
  profileName: string;
  currentPlan: PlanData;
  otherPlans: PlanData[];
  selectedObjectId: string | null;
  selectedZoneId: string | null;
  activeTab: 'editor' | 'inventory' | 'validation' | 'ai' | '3d';
  tool: 'select' | 'move' | 'rotate' | 'zone' | 'add';
  validationResults: ValidationResult[];
  aiRecommendations: AIRecommendation[];
  zoom: number;
  panOffset: { x: number; y: number };
  customObjectTypes: CustomObjectType[];
  highlightedIds: { zones: string[]; objects: string[]; type: 'warning' | 'error' | 'info' };
}

type AppAction =
  | { type: 'SET_PAGE'; payload: AppState['currentPage'] }
  | { type: 'SET_PLAN'; payload: PlanData }
  | { type: 'OPEN_PROJECT'; payload: PlanData }
  | { type: 'RENAME_PROJECT'; id: string; name: string }
  | { type: 'SET_PROFILE_NAME'; payload: string }
  | { type: 'RESTORE_WORKSPACE'; payload: WorkspaceData }
  | { type: 'IMPORT_LEGACY_WORKSPACE'; payload: WorkspaceData }
  | { type: 'CREATE_NEW_PLAN' }
  | { type: 'RESET_TO_DEMO' }
  | { type: 'SELECT_OBJECT'; payload: string | null }
  | { type: 'SELECT_ZONE'; payload: string | null }
  | { type: 'SET_TAB'; payload: AppState['activeTab'] }
  | { type: 'SET_TOOL'; payload: AppState['tool'] }
  | { type: 'UPDATE_OBJECT'; payload: EquipmentObject }
  | { type: 'DELETE_OBJECT'; payload: string }
  | { type: 'ADD_OBJECT'; payload: EquipmentObject }
  | { type: 'UPDATE_ZONE'; payload: FunctionalZone }
  | { type: 'DELETE_ZONE'; payload: string }
  | { type: 'ADD_ZONE'; payload: FunctionalZone }
  | { type: 'SET_VALIDATION'; payload: ValidationResult[] }
  | { type: 'SET_AI_RECOMMENDATIONS'; payload: AIRecommendation[] }
  | { type: 'SET_ZOOM'; payload: number }
  | { type: 'SET_PAN'; payload: { x: number; y: number } }
  | { type: 'APPLY_RECOMMENDATION'; payload: string }
  | { type: 'ADD_CUSTOM_OBJECT_TYPE'; payload: CustomObjectType }
  | { type: 'DELETE_CUSTOM_OBJECT_TYPE'; payload: string }
  | { type: 'APPLY_ASSISTANT_RESULT'; projectId: string; plan?: PlanData; highlights: AppState['highlightedIds'] }
  | { type: 'CLEAR_HIGHLIGHTS' };

const initialStateTemplate: AppState = {
  currentPage: 'home',
  profileName: 'Пользователь',
  currentPlan: demoPlan,
  otherPlans: includeDemoProjects(demoPlan, []),
  selectedObjectId: null,
  selectedZoneId: null,
  activeTab: 'editor',
  tool: 'select',
  validationResults: [],
  aiRecommendations: [],
  zoom: 50,
  panOffset: { x: 0, y: 0 },
  customObjectTypes: [],
  highlightedIds: EMPTY_HIGHLIGHTS,
};

function initializeWorkspace(data: WorkspaceData): AppState {
  const [currentPlan = demoPlan, ...otherPlans] = [...data.plans].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    ...initialStateTemplate,
    profileName: data.profileName,
    currentPlan,
    otherPlans,
    customObjectTypes: data.customObjectTypes,
  };
}

function setCurrentPlan(state: AppState, plan: PlanData): AppState {
  const switchingProjects = plan.id !== state.currentPlan.id;
  return {
    ...state,
    currentPlan: plan,
    otherPlans: switchingProjects
      ? [state.currentPlan, ...state.otherPlans.filter((saved) => saved.id !== plan.id)]
      : state.otherPlans,
    selectedObjectId: null,
    selectedZoneId: null,
    validationResults: [],
    aiRecommendations: [],
    highlightedIds: switchingProjects ? EMPTY_HIGHLIGHTS : state.highlightedIds,
  };
}

function openProject(state: AppState, plan: PlanData): AppState {
  return {
    ...setCurrentPlan(state, plan),
    currentPage: 'editor',
    activeTab: 'editor',
    tool: 'select',
    zoom: initialStateTemplate.zoom,
    panOffset: initialStateTemplate.panOffset,
    highlightedIds: EMPTY_HIGHLIGHTS,
  };
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_PAGE':
      return { ...state, currentPage: action.payload };

    case 'SET_PLAN':
      return setCurrentPlan(state, action.payload);

    case 'OPEN_PROJECT':
      return openProject(state, action.payload);

    case 'RENAME_PROJECT': {
      const name = action.name.trim();
      if (!name) return state;
      const rename = (plan: PlanData) => plan.id === action.id && plan.name !== name
        ? { ...plan, name, updatedAt: new Date().toISOString() }
        : plan;

      return state.currentPlan.id === action.id
        ? { ...state, currentPlan: rename(state.currentPlan) }
        : { ...state, otherPlans: state.otherPlans.map(rename) };
    }

    case 'SET_PROFILE_NAME':
      return { ...state, profileName: action.payload.trim() || state.profileName };

    case 'RESTORE_WORKSPACE':
      return { ...initializeWorkspace(action.payload), currentPage: 'account' };

    case 'IMPORT_LEGACY_WORKSPACE': {
      const merged = withLocalCopies({
        profileName: state.profileName,
        plans: [state.currentPlan, ...state.otherPlans],
        customObjectTypes: state.customObjectTypes,
      }, action.payload);
      return {
        ...state,
        otherPlans: merged.plans.filter((plan) => plan.id !== state.currentPlan.id),
        customObjectTypes: merged.customObjectTypes,
      };
    }

    case 'SELECT_OBJECT':
      return {
        ...state,
        selectedObjectId: action.payload,
        selectedZoneId: null,
        highlightedIds: EMPTY_HIGHLIGHTS,
      };

    case 'SELECT_ZONE':
      return {
        ...state,
        selectedZoneId: action.payload,
        selectedObjectId: null,
        highlightedIds: EMPTY_HIGHLIGHTS,
      };

    case 'SET_TAB':
      return {
        ...state,
        activeTab: action.payload,
        // highlightedIds НЕ сбрасываем — иначе анализ с ИИ не видно на редакторе
      };

    case 'SET_TOOL':
      return { ...state, tool: action.payload };

    case 'UPDATE_OBJECT': {
      const objects = state.currentPlan.objects.map((obj) =>
        obj.id === action.payload.id ? action.payload : obj,
      );
      return {
        ...state,
        currentPlan: { ...state.currentPlan, objects, updatedAt: new Date().toISOString() },
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'DELETE_OBJECT': {
      const objects = state.currentPlan.objects.filter((obj) => obj.id !== action.payload);
      return {
        ...state,
        currentPlan: { ...state.currentPlan, objects, updatedAt: new Date().toISOString() },
        selectedObjectId: state.selectedObjectId === action.payload ? null : state.selectedObjectId,
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'ADD_OBJECT': {
      const objects = [...state.currentPlan.objects, action.payload];
      return {
        ...state,
        currentPlan: { ...state.currentPlan, objects, updatedAt: new Date().toISOString() },
        selectedObjectId: action.payload.id,
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'UPDATE_ZONE': {
      const zones = state.currentPlan.zones.map((z) =>
        z.id === action.payload.id ? action.payload : z,
      );
      return {
        ...state,
        currentPlan: { ...state.currentPlan, zones, updatedAt: new Date().toISOString() },
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'DELETE_ZONE': {
      const zones = state.currentPlan.zones.filter((z) => z.id !== action.payload);
      const objects = state.currentPlan.objects.map((obj) =>
        obj.zoneId === action.payload ? { ...obj, zoneId: null } : obj,
      );
      return {
        ...state,
        currentPlan: { ...state.currentPlan, zones, objects, updatedAt: new Date().toISOString() },
        selectedZoneId: state.selectedZoneId === action.payload ? null : state.selectedZoneId,
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'ADD_ZONE': {
      const zones = [...state.currentPlan.zones, action.payload];
      return {
        ...state,
        currentPlan: { ...state.currentPlan, zones, updatedAt: new Date().toISOString() },
        highlightedIds: EMPTY_HIGHLIGHTS,
      };
    }

    case 'SET_VALIDATION':
      return { ...state, validationResults: action.payload };

    case 'SET_AI_RECOMMENDATIONS':
      return { ...state, aiRecommendations: action.payload };

    case 'SET_ZOOM':
      return { ...state, zoom: action.payload };

    case 'SET_PAN':
      return { ...state, panOffset: action.payload };

    case 'APPLY_RECOMMENDATION': {
      const rec = state.aiRecommendations.find((r) => r.id === action.payload);
      if (!rec || !rec.action) return state;
      if (rec.action.type === 'add_object') {
        const newId = uuidv4();
        const newObj: EquipmentObject = {
          id: newId,
          ...rec.action.data,
        };
        return {
          ...state,
          currentPlan: {
            ...state.currentPlan,
            objects: [...state.currentPlan.objects, newObj],
            updatedAt: new Date().toISOString(),
          },
          selectedObjectId: newId,
          activeTab: 'editor',
          highlightedIds: EMPTY_HIGHLIGHTS,
        };
      }
      if (rec.action.type === 'move_object') {
        const objects = state.currentPlan.objects.map((obj) =>
          obj.id === rec.action!.data.id
            ? { ...obj, x: rec.action!.data.x, y: rec.action!.data.y }
            : obj,
        );
        return {
          ...state,
          currentPlan: { ...state.currentPlan, objects, updatedAt: new Date().toISOString() },
          selectedObjectId: rec.action.data.id,
          activeTab: 'editor',
          highlightedIds: EMPTY_HIGHLIGHTS,
        };
      }
      return state;
    }
    case 'ADD_CUSTOM_OBJECT_TYPE': {
      const customObjectTypes = [...state.customObjectTypes, action.payload];
      return { ...state, customObjectTypes };
    }
    case 'DELETE_CUSTOM_OBJECT_TYPE': {
      const customObjectTypes = state.customObjectTypes.filter((t) => t.id !== action.payload);
      return { ...state, customObjectTypes };
    }

    case 'RESET_TO_DEMO': {
      const currentPlan = state.otherPlans.find((plan) => plan.id === demoPlan.id) ?? demoPlan;
      const otherPlans = state.otherPlans.filter((plan) => plan.id !== currentPlan.id);
      return {
        ...initialStateTemplate,
        currentPlan,
        otherPlans: includeDemoProjects(currentPlan, otherPlans),
        profileName: state.profileName,
        customObjectTypes: state.customObjectTypes,
      };
    }

    case 'APPLY_ASSISTANT_RESULT': {
      if (state.currentPage !== 'editor' || state.currentPlan.id !== action.projectId) return state;
      const nextState = action.plan ? setCurrentPlan(state, action.plan) : state;
      return { ...nextState, highlightedIds: action.highlights };
    }

    case 'CLEAR_HIGHLIGHTS':
      return { ...state, highlightedIds: EMPTY_HIGHLIGHTS };

    case 'CREATE_NEW_PLAN': {
      const now = new Date().toISOString();
      return openProject(state, {
        id: `plan-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: 'Новый чертёж',
        createdAt: now,
        updatedAt: now,
        room: {
          id: `room-${Date.now()}`,
          name: 'Зал',
          width: 10,
          height: 10,
          walls: [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
            { x: 0, y: 10 },
          ],
        },
        zones: [],
        objects: [],
      });
    }

    default:
      return state;
  }
}

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  saveWorkspace: () => Promise<boolean>;
  resolveConflict: () => Promise<void>;
  saveStatus: SaveStatus;
  email: string;
  assistantHistoryKey: string;
} | null>(null);

interface AppProviderProps {
  client: SupabaseClient;
  userId: string;
  email: string;
  namespace: string;
  remote: WorkspaceVersion;
  draft: WorkspaceVersion | null;
  children: ReactNode;
}

export function AppProvider({ client, userId, email, namespace, remote, draft, children }: AppProviderProps) {
  const [state, dispatch] = useReducer(appReducer, draft?.data ?? remote.data, initializeWorkspace);
  const { profileName, currentPlan, otherPlans, customObjectTypes } = state;
  const data = useMemo(() => ({ profileName, plans: [currentPlan, ...otherPlans], customObjectTypes }),
    [profileName, currentPlan, otherPlans, customObjectTypes]);
  const sync = useWorkspaceSync({
    client, userId, namespace, remote, draft, data,
    onResolve: (workspace) => dispatch({ type: 'RESTORE_WORKSPACE', payload: workspace }),
  });

  return (
    <AppContext.Provider value={{ state, dispatch, email, assistantHistoryKey: `${namespace}:assistant`, ...sync }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppState must be used within AppProvider');
  return context;
}

export function pointInPolygon(
  point: { x: number; y: number },
  polygon: { x: number; y: number }[],
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x,
      yi = polygon[i].y;
    const xj = polygon[j].x,
      yj = polygon[j].y;
    const intersect =
      yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getObjectCenter(obj: EquipmentObject): { x: number; y: number } {
  return { x: obj.x + obj.width / 2, y: obj.y + obj.height / 2 };
}

export function calculateZoneArea(zone: FunctionalZone): number {
  const points = zone.points;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
}

export function objectsOverlap(a: EquipmentObject, b: EquipmentObject): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

export function objectOutsideRoom(obj: EquipmentObject, room: PlanData['room']): boolean {
  return (
    obj.x < 0 ||
    obj.y < 0 ||
    obj.x + obj.width > room.width ||
    obj.y + obj.height > room.height
  );
}

export function validatePlan(plan: PlanData): ValidationResult[] {
  const results: ValidationResult[] = [];
  const ids = new Set<string>();

  plan.objects.forEach((obj) => {
    if (ids.has(obj.id)) {
      results.push({
        type: 'error',
        message: `Дублирующийся ID: ${obj.id} (${obj.name})`,
        objectId: obj.id,
      });
    }
    ids.add(obj.id);
  });

  plan.objects.forEach((obj) => {
    if (objectOutsideRoom(obj, plan.room)) {
      results.push({
        type: 'warning',
        message: `Объект "${obj.name}" расположен за пределами помещения`,
        objectId: obj.id,
        position: { x: obj.x, y: obj.y },
      });
    }
  });

  for (let i = 0; i < plan.objects.length; i++) {
    for (let j = i + 1; j < plan.objects.length; j++) {
      if (objectsOverlap(plan.objects[i], plan.objects[j])) {
        results.push({
          type: 'warning',
          message: `Пересечение объектов: "${plan.objects[i].name}" и "${plan.objects[j].name}"`,
          objectId: plan.objects[i].id,
        });
      }
    }
  }

  plan.objects.forEach((obj) => {
    if (obj.zoneId) {
      const zone = plan.zones.find((z) => z.id === obj.zoneId);
      if (!zone) {
        results.push({
          type: 'error',
          message: `Объект "${obj.name}" привязан к несуществующей зоне ${obj.zoneId}`,
          objectId: obj.id,
          zoneId: obj.zoneId,
        });
      } else {
        const center = getObjectCenter(obj);
        if (!pointInPolygon(center, zone.points)) {
          results.push({
            type: 'info',
            message: `Объект "${obj.name}" физически вне зоны "${zone.name}"`,
            objectId: obj.id,
            zoneId: zone.id,
          });
        }
      }
    }
  });

  if (results.length === 0) {
    results.push({ type: 'info', message: 'План прошёл все проверки. Ошибок не обнаружено.' });
  }

  return results;
}

export function generateAIRecommendations(plan: PlanData): AIRecommendation[] {
  const recommendations: AIRecommendation[] = [];
  const roomArea = plan.room.width * plan.room.height;
  const objectsArea = plan.objects.reduce((sum, obj) => sum + obj.width * obj.height, 0);
  const freeArea = roomArea - objectsArea;
  const freeAreaPercent = (freeArea / roomArea) * 100;

  const cashWindows = plan.objects.filter((o) => o.type === 'cash_window');
  const workplaces = plan.objects.filter((o) => o.type === 'workplace');
  const waitingSeats = plan.objects.filter((o) => o.type === 'waiting_seat');
  const shelves = plan.objects.filter((o) => o.type === 'shelf');
  const cameras = plan.objects.filter((o) => o.type === 'camera');

  const waitingZone = plan.zones.find((z) => z.type === 'waiting');
  if (waitingZone && waitingSeats.length < 6) {
    const zoneArea = calculateZoneArea(waitingZone);
    recommendations.push({
      id: uuidv4(),
      title: 'Увеличить количество мест ожидания',
      description: `В зоне ожидания (${waitingZone.name}, ${zoneArea.toFixed(1)} м²) размещено только ${waitingSeats.length} мест. Рекомендуется добавить ещё 2-3 места.`,
      reason: `Свободная площадь зоны ожидания составляет ${(zoneArea - waitingSeats.length * 0.25).toFixed(1)} м².`,
      affectedZones: [waitingZone.id],
      affectedObjects: waitingSeats.map((s) => s.id),
      impact: `Увеличение пропускной способности на 50%. Свободная площадь уменьшится на ~1 м².`,
      assumption: 'Норматив: 1 место на каждые 20 клиентов в час пик.',
      action: {
        type: 'add_object',
        data: {
          type: 'waiting_seat',
          name: 'Кресло ожидания (доп.)',
          x: 1.5,
          y: 5.0,
          width: 0.5,
          height: 0.5,
          rotation: 0,
          zoneId: waitingZone.id,
          attributes: { Тип: 'Кресло с подлокотниками' },
          color: '#DB2777',
        },
      },
    });
  }

  const storageZone = plan.zones.find((z) => z.type === 'storage');
  if (storageZone) {
    const storageArea = calculateZoneArea(storageZone);
    const shelfArea = shelves.reduce((sum, s) => sum + s.width * s.height, 0);
    const storageUtilization = (shelfArea / storageArea) * 100;
    if (storageUtilization < 30) {
      recommendations.push({
        id: uuidv4(),
        title: 'Добавить стеллажи в зоне хранения',
        description: `Зона хранения (${storageZone.name}, ${storageArea.toFixed(1)} м²) заполнена стеллажами на ${storageUtilization.toFixed(0)}%. Можно добавить ещё 2 стеллажа.`,
        reason: `Свободное пространство позволяет разместить доп. оборудование без нарушения проходов.`,
        affectedZones: [storageZone.id],
        affectedObjects: shelves.map((s) => s.id),
        impact: `Увеличение вместимости на ~80 посылок. Свободная площадь уменьшится на ~1.5 м².`,
        action: {
          type: 'add_object',
          data: {
            type: 'shelf',
            name: 'Стеллаж для посылок E',
            x: 11.0,
            y: 9.0,
            width: 1.5,
            height: 0.5,
            rotation: 0,
            zoneId: storageZone.id,
            attributes: { Вместимость: '40 посылок', Ярусы: '4' },
            color: '#D97706',
          },
        },
      });
    }
  }

  const zonesWithoutCameras = plan.zones.filter((zone) => {
    const zoneCameras = cameras.filter((cam) => cam.zoneId === zone.id);
    return zoneCameras.length === 0 && zone.type !== 'corridor';
  });
  if (zonesWithoutCameras.length > 0) {
    recommendations.push({
      id: uuidv4(),
      title: 'Установить камеры в зонах без видеонаблюдения',
      description: `Зоны без видеонаблюдения: ${zonesWithoutCameras.map((z) => z.name).join(', ')}.`,
      reason: 'Требования безопасности предусматривают видеонаблюдение во всех зонах.',
      affectedZones: zonesWithoutCameras.map((z) => z.id),
      affectedObjects: [],
      impact: 'Повышение безопасности. +' + zonesWithoutCameras.length + ' камер.',
      assumption: 'Правило: минимум 1 камера на каждую функциональную зону.',
    });
  }

  if (freeAreaPercent > 60) {
    recommendations.push({
      id: uuidv4(),
      title: 'Высокая доля свободной площади',
      description: `${freeAreaPercent.toFixed(0)}% площади свободно (${freeArea.toFixed(1)} м² из ${roomArea.toFixed(1)} м²).`,
      reason: 'Оптимальная загрузка — 40-60%.',
      affectedZones: [],
      affectedObjects: [],
      impact: 'Добавление оборудования повысит эффективность.',
      assumption: 'Норматив загрузки: 40-60% для отделений среднего размера.',
    });
  }

  if (cashWindows.length > 0 && workplaces.length < cashWindows.length) {
    recommendations.push({
      id: uuidv4(),
      title: 'Недостаточно рабочих мест для операторов',
      description: `Рабочих мест (${workplaces.length}) меньше кассовых окон (${cashWindows.length}).`,
      reason: 'Каждое окно должно иметь закреплённое рабочее место.',
      affectedZones: ['zone-service'],
      affectedObjects: [...cashWindows.map((c) => c.id), ...workplaces.map((w) => w.id)],
      impact: `Добавление ${cashWindows.length - workplaces.length} рабочих мест.`,
      assumption: 'Правило: 1 рабочее место на каждое кассовое окно.',
      action: {
        type: 'add_object',
        data: {
          type: 'workplace',
          name: 'Рабочее место оператора (доп.)',
          x: 13.5,
          y: 2.2,
          width: 1.4,
          height: 0.8,
          rotation: 0,
          zoneId: 'zone-service',
          attributes: { Сотрудник: 'Не назначен', ПК: 'Не укомплектовано' },
          color: '#2563EB',
        },
      },
    });
  }

  return recommendations;
}
