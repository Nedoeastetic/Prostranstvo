import { OBJECT_DEFAULT_COLORS, ZONE_TYPE_COLORS } from "./types";
import type { ObjectType, PlanData, ZoneType } from "./types";

export function normalizePlan(draft: any): PlanData | null {
  if (!draft || !draft.room || !draft.room.width || !draft.room.height) {
    return null;
  }

  const width = Number(draft.room.width);
  const height = Number(draft.room.height);

  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0.1 || height < 0.1) return null;

  const zones = (Array.isArray(draft.zones) ? draft.zones : []).filter(Boolean).map((z: any, i: number) => {
    const type: ZoneType = Object.prototype.hasOwnProperty.call(ZONE_TYPE_COLORS, z.type) ? z.type : "corridor";
    return {
      id: typeof z.id === "string" && z.id ? z.id : `zone-${i + 1}`,
      name: typeof z.name === "string" && z.name ? z.name : `Зона ${i + 1}`,
      type,
      points: (Array.isArray(z.points) ? z.points : []).filter(Boolean).map((p: any) => ({
        x: Math.max(0, Math.min(width, Number(p.x) || 0)),
        y: Math.max(0, Math.min(height, Number(p.y) || 0)),
      })),
      color: typeof z.color === "string" ? z.color : ZONE_TYPE_COLORS[type],
    };
  });

  const objects = (Array.isArray(draft.objects) ? draft.objects : []).filter(Boolean).map((obj: any, i: number) => {
    const type: ObjectType = Object.prototype.hasOwnProperty.call(OBJECT_DEFAULT_COLORS, obj.type) ? obj.type : "workplace";
    const rawWidth = Number(obj.width);
    const rawHeight = Number(obj.height);
    const w = Number.isFinite(rawWidth) ? Math.max(0.2, rawWidth || 0.5) : 0.5;
    const h = Number.isFinite(rawHeight) ? Math.max(0.2, rawHeight || 0.5) : 0.5;
    const x = Math.max(0, Math.min(width - w, Number(obj.x) || 0));
    const y = Math.max(0, Math.min(height - h, Number(obj.y) || 0));
    
    return {
      id: typeof obj.id === "string" && obj.id ? obj.id : `obj-${i + 1}`,
      type,
      name: typeof obj.name === "string" && obj.name ? obj.name : "Объект",
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      width: Math.round(w * 10) / 10,
      height: Math.round(h * 10) / 10,
      rotation: [0, 90, 180, 270].includes(Number(obj.rotation)) ? Number(obj.rotation) : 0,
      zoneId: typeof obj.zoneId === "string" ? obj.zoneId : null,
      attributes: obj.attributes && typeof obj.attributes === "object" && !Array.isArray(obj.attributes)
        ? Object.fromEntries(Object.entries(obj.attributes).map(([key, value]) => [key, String(value)]))
        : {},
      color: typeof obj.color === "string" ? obj.color : OBJECT_DEFAULT_COLORS[type],
    };
  });

  return {
    id:
      (typeof draft.id === "string" && draft.id) ||
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `plan-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    name: typeof draft.name === "string" && draft.name ? draft.name : "Новый чертёж",
    room: {
      id: typeof draft.room.id === "string" && draft.room.id ? draft.room.id : "room-1",
      name: typeof draft.room.name === "string" && draft.room.name ? draft.room.name : "Зал",
      width: Math.round(width * 10) / 10,
      height: Math.round(height * 10) / 10,
      walls: Array.isArray(draft.room.walls) ? draft.room.walls.filter((p: any) =>
        p && Number.isFinite(p.x) && Number.isFinite(p.y),
      ) : [],
    },
    zones,
    objects,
    createdAt: typeof draft.createdAt === "string" ? draft.createdAt : new Date().toISOString(),
    updatedAt: typeof draft.updatedAt === "string" ? draft.updatedAt : new Date().toISOString(),
  };
}
