import type { PlanData } from "../types";

export default function PlanPreview({
  plan,
  className = "w-full h-auto rounded-lg bg-[#0a0a0a]",
  decorative = false,
}: {
  plan: PlanData;
  className?: string;
  decorative?: boolean;
}) {
  const padding = 6;
  const maxW = 220;
  const maxH = 140;
  const scale = Math.min(maxW / plan.room.width, maxH / plan.room.height);
  const width = plan.room.width * scale + padding * 2;
  const height = plan.room.height * scale + padding * 2;

  const zoneColors: Record<string, string> = {
    entrance: "#3b82f6",
    waiting: "#8b5cf6",
    service: "#f59e0b",
    storage: "#10b981",
    office: "#6366f1",
    technical: "#64748b",
    corridor: "#475569",
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `Мини-превью чертежа «${plan.name}»`}
    >
      <rect
        x={padding}
        y={padding}
        width={plan.room.width * scale}
        height={plan.room.height * scale}
        fill="#0f172a"
        stroke="#334155"
        strokeWidth={1}
      />
      {plan.zones.map((zone) => {
        const points = zone.points
          .map((point) => `${padding + point.x * scale},${padding + point.y * scale}`)
          .join(" ");
        const color = zoneColors[zone.type] ?? "#475569";
        return (
          <polygon
            key={zone.id}
            points={points}
            fill={color}
            fillOpacity={0.25}
            stroke={color}
            strokeWidth={0.5}
          />
        );
      })}
      {plan.objects.map((obj) => (
        <rect
          key={obj.id}
          x={padding + obj.x * scale}
          y={padding + obj.y * scale}
          width={Math.max(1, obj.width * scale)}
          height={Math.max(1, obj.height * scale)}
          fill="#e2e8f0"
          fillOpacity={0.85}
          stroke="#94a3b8"
          strokeWidth={0.3}
          rx={0.5}
        />
      ))}
    </svg>
  );
}
