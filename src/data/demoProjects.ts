import { OBJECT_DEFAULT_COLORS, OBJECT_DEFAULT_SIZES, OBJECT_TYPE_LABELS, ZONE_TYPE_COLORS } from '../types';
import type { EquipmentObject, FunctionalZone, ObjectType, PlanData } from '../types';
import { demoPlan } from './demoPlan';

function rectangle(x: number, y: number, width: number, height: number) {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

function equipment(id: string, type: ObjectType, x: number, y: number, zoneId: string): EquipmentObject {
  return {
    id,
    type,
    name: OBJECT_TYPE_LABELS[type],
    x,
    y,
    ...OBJECT_DEFAULT_SIZES[type],
    rotation: 0,
    zoneId,
    attributes: {},
    color: OBJECT_DEFAULT_COLORS[type],
  };
}

const warehouse: FunctionalZone = {
  id: 'warehouse-27',
  name: 'Склад посылок',
  type: 'storage',
  points: rectangle(0, 3, 14, 6),
  color: ZONE_TYPE_COLORS.storage,
};

const dispatchArea: FunctionalZone = {
  id: 'dispatch-27',
  name: 'Приём и сортировка',
  type: 'office',
  points: rectangle(0, 0, 14, 3),
  color: ZONE_TYPE_COLORS.office,
};

const branch27: PlanData = {
  id: 'demo-plan-027',
  name: 'Отделение №27',
  createdAt: '2025-12-01T10:00:00Z',
  updatedAt: '2026-01-12T12:00:00Z',
  room: { id: 'room-027', name: 'Складское отделение', width: 14, height: 9, walls: rectangle(0, 0, 14, 9) },
  zones: [dispatchArea, warehouse],
  objects: [
    equipment('sorting-27', 'sorting_table', 2, 1, dispatchArea.id),
    equipment('shelf-27-1', 'parcel_shelf', 1, 4, warehouse.id),
    equipment('shelf-27-2', 'parcel_shelf', 1, 6, warehouse.id),
    equipment('shelf-27-3', 'parcel_shelf', 1, 8, warehouse.id),
    equipment('shelf-27-4', 'parcel_shelf', 6, 4, warehouse.id),
    equipment('shelf-27-5', 'parcel_shelf', 6, 6, warehouse.id),
    equipment('shelf-27-6', 'parcel_shelf', 6, 8, warehouse.id),
    equipment('shelf-27-7', 'parcel_shelf', 11, 5, warehouse.id),
  ],
};

const service: FunctionalZone = {
  id: 'service-8',
  name: 'Зона обслуживания',
  type: 'service',
  points: rectangle(0, 0, 8, 3),
  color: ZONE_TYPE_COLORS.service,
};

const waiting: FunctionalZone = {
  id: 'waiting-8',
  name: 'Зона ожидания',
  type: 'waiting',
  points: rectangle(0, 3, 8, 3),
  color: ZONE_TYPE_COLORS.waiting,
};

const branch8: PlanData = {
  id: 'demo-plan-008',
  name: 'Отделение №8',
  createdAt: '2025-12-01T10:00:00Z',
  updatedAt: '2026-01-08T12:00:00Z',
  room: { id: 'room-008', name: 'Малый зал', width: 8, height: 6, walls: rectangle(0, 0, 8, 6) },
  zones: [service, waiting],
  objects: [
    equipment('cash-8-1', 'cash_window', 1, 1, service.id),
    equipment('cash-8-2', 'cash_window', 3.4, 1, service.id),
    equipment('cash-8-3', 'cash_window', 5.8, 1, service.id),
    equipment('seat-8-1', 'waiting_seat', 1, 4.5, waiting.id),
    equipment('seat-8-2', 'waiting_seat', 3.4, 4.5, waiting.id),
    equipment('seat-8-3', 'waiting_seat', 5.8, 4.5, waiting.id),
  ],
};

export const demoProjects = [demoPlan, branch27, branch8];
