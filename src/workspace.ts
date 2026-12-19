import { v4 as uuid } from 'uuid';
import { demoProjects } from './data/demoProjects';
import { parsePlan } from './planFile';
import type { CustomObjectType, PlanData } from './types';

export interface WorkspaceData {
  profileName: string;
  plans: PlanData[];
  customObjectTypes: CustomObjectType[];
}

export interface WorkspaceVersion {
  data: WorkspaceData;
  revision: number | null;
}

export function blankWorkspace(profileName: string): WorkspaceData {
  return { profileName, plans: demoProjects, customObjectTypes: [] };
}

function parseWorkspace(data: WorkspaceData): WorkspaceData {
  if (typeof data?.profileName !== 'string' || !Array.isArray(data.plans) ||
      !Array.isArray(data.customObjectTypes) || !data.plans.length) {
    throw new Error('Некорректный формат чертежей аккаунта.');
  }
  return { ...data, plans: data.plans.map(parsePlan) };
}

export async function fetchWorkspace(userId: string): Promise<WorkspaceVersion | null> {
  const response = await fetch('/api/workspace', { headers: { 'X-Workspace-Owner': userId } });
  if (!response.ok) throw new Error(`Ошибка загрузки чертежей (${response.status}).`);
  const version: WorkspaceVersion | null = await response.json();
  return version ? { data: parseWorkspace(version.data), revision: version.revision } : null;
}

export class RevisionConflict extends Error {}

export async function writeWorkspace(userId: string, version: WorkspaceVersion) {
  const response = await fetch('/api/workspace', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Workspace-Owner': userId },
    body: JSON.stringify(version),
  });
  if (response.status === 409) throw new RevisionConflict();
  if (!response.ok) throw new Error(`Ошибка сохранения чертежей (${response.status}).`);
  const { revision }: { revision: number } = await response.json();
  return revision;
}

export function readDraft(key: string): WorkspaceVersion | null {
  try {
    const value = localStorage.getItem(`${key}:draft`);
    if (!value) return null;
    const draft: WorkspaceVersion = JSON.parse(value);
    return { data: parseWorkspace(draft.data), revision: draft.revision };
  } catch {
    return null;
  }
}

export function saveDraft(key: string, draft: WorkspaceVersion | null) {
  try {
    if (draft) localStorage.setItem(`${key}:draft`, JSON.stringify(draft));
    else localStorage.removeItem(`${key}:draft`);
  } catch (error) {
    console.warn('Workspace draft storage is unavailable.', error);
  }
}

// JSONB can return fields and projects in a different order than the client sent.
export function sameWorkspace(a: WorkspaceData, b: WorkspaceData) {
  const plans = (workspace: WorkspaceData) => [...workspace.plans].sort((a, b) => a.id.localeCompare(b.id));
  return canonicalJson({ ...a, plans: plans(a) }) === canonicalJson({ ...b, plans: plans(b) });
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)));
  });
}

export function withLocalCopies(remote: WorkspaceData, local: WorkspaceData): WorkspaceData {
  const remotePlans = new Map(remote.plans.map((plan) => [plan.id, plan]));
  const plans = [...remote.plans];
  for (const plan of local.plans) {
    const original = remotePlans.get(plan.id);
    if (!original) plans.push(plan);
    else if (canonicalJson(plan) !== canonicalJson(original)) {
      plans.push({ ...plan, id: uuid(), name: `${plan.name} (локальная копия)`, updatedAt: new Date().toISOString() });
    }
  }
  const types = new Map([...local.customObjectTypes, ...remote.customObjectTypes].map((type) => [type.id, type]));
  return { ...remote, plans, customObjectTypes: [...types.values()] };
}

export function legacyWorkspace(): WorkspaceData | null {
  try {
    const saved = JSON.parse(localStorage.getItem('pochta_prostranstvo_state') ?? 'null');
    if (!saved) return null;
    const plans = [saved.currentPlan, ...(Array.isArray(saved.otherPlans) ? saved.otherPlans : [])]
      .flatMap((data) => {
        try { return [parsePlan(data)]; } catch { return []; }
      });
    if (!plans.length) return null;
    const customObjectTypes = JSON.parse(localStorage.getItem('pochta_prostranstvo_custom_objects') ?? '[]');
    return { profileName: '', plans, customObjectTypes: Array.isArray(customObjectTypes) ? customObjectTypes : [] };
  } catch {
    return null;
  }
}
