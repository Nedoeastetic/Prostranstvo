import { v4 as uuid } from 'uuid';
import { OBJECT_DEFAULT_COLORS, ZONE_TYPE_COLORS } from './types';
import type { ObjectType, PlanData, ZoneType } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function points(value: unknown): value is { x: number; y: number }[] {
  return Array.isArray(value) && value.every((point) =>
    isRecord(point) && isFiniteNumber(point.x) && isFiniteNumber(point.y),
  );
}

export async function readPlanFile(file: File): Promise<PlanData> {
  let data: unknown;
  try {
    data = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Не удалось прочитать файл JSON.');
  }
  return parsePlan(data);
}

export function parsePlan(data: unknown): PlanData {
  if (!isRecord(data) || !isRecord(data.room) || !Array.isArray(data.zones) || !Array.isArray(data.objects)) {
    throw new Error('В файле должны быть помещение, зоны и объекты чертежа.');
  }

  const { room } = data;
  if (!isFiniteNumber(room.width) || room.width <= 0 || !isFiniteNumber(room.height) || room.height <= 0 ||
      (room.walls !== undefined && !points(room.walls))) {
    throw new Error('В файле некорректные размеры или стены помещения.');
  }

  const zones = data.zones.map((zone: unknown) => {
    if (!isRecord(zone) || typeof zone.id !== 'string' || typeof zone.name !== 'string' ||
        typeof zone.type !== 'string' || !Object.prototype.hasOwnProperty.call(ZONE_TYPE_COLORS, zone.type) ||
        !points(zone.points)) {
      throw new Error('В файле есть зона с некорректными данными.');
    }
    const type = zone.type as ZoneType;
    return {
      ...zone,
      id: zone.id,
      name: zone.name,
      type,
      points: zone.points,
      color: typeof zone.color === 'string' ? zone.color : ZONE_TYPE_COLORS[type],
    };
  });

  const objects = data.objects.map((object: unknown) => {
    if (!isRecord(object) || typeof object.id !== 'string' || typeof object.name !== 'string' ||
        typeof object.type !== 'string' || !Object.prototype.hasOwnProperty.call(OBJECT_DEFAULT_COLORS, object.type) ||
        !isFiniteNumber(object.x) || !isFiniteNumber(object.y) ||
        !isFiniteNumber(object.width) || !isFiniteNumber(object.height)) {
      throw new Error('В файле есть объект с некорректными данными.');
    }
    const type = object.type as ObjectType;
    const attributes = isRecord(object.attributes) ? Object.fromEntries(
      Object.entries(object.attributes).map(([key, value]) => [key, String(value)]),
    ) : {};
    return {
      ...object,
      id: object.id,
      name: object.name,
      type,
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
      rotation: isFiniteNumber(object.rotation) ? object.rotation : 0,
      zoneId: typeof object.zoneId === 'string' ? object.zoneId : null,
      color: typeof object.color === 'string' ? object.color : OBJECT_DEFAULT_COLORS[type],
      attributes,
    };
  });

  const now = new Date().toISOString();
  return {
    ...data,
    id: typeof data.id === 'string' && data.id ? data.id : uuid(),
    name: typeof data.name === 'string' && data.name.trim() ? data.name : 'Импортированный чертёж',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : now,
    room: {
      ...room,
      id: typeof room.id === 'string' ? room.id : uuid(),
      name: typeof room.name === 'string' ? room.name : 'Помещение',
      width: room.width,
      height: room.height,
      walls: points(room.walls) ? room.walls : [],
    },
    zones,
    objects,
  };
}

export function downloadPlanFile(plan: PlanData) {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const name = plan.name.trim().replace(/[^\p{L}\p{N} _-]+/gu, '_').slice(0, 100).trim();
  link.href = url;
  link.download = `${name || 'Чертёж'}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
