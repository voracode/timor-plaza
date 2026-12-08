"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Chart colours come from the logo mark, so they follow the brand (and read in both themes). */
const SERIES = ["var(--color-mark-blue)", "var(--color-mark-orange)", "var(--color-mark-green)", "var(--color-mark-red)", "var(--color-mark-yellow)", "var(--color-mark-lime)"];

const AXIS = { fontSize: 12, fill: "var(--color-muted)" } as const;
const TOOLTIP = {
  contentStyle: { background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 12, color: "var(--color-foreground)", fontSize: 13 },
  labelStyle: { fontWeight: 600 },
  cursor: { fill: "var(--color-line)", opacity: 0.5 },
} as const;

const DEPARTMENT_LABEL: Record<string, string> = {
  GENERAL: "General",
  LEASING: "Leasing",
  MARKETING_EVENTS: "Marketing & events",
  HOTEL: "Hotel",
  CENTRE_MANAGEMENT: "Centre mgmt",
  HR: "Careers & HR",
};

interface DayRow {
  day: string;
  department: string;
  count: number;
}

/** Inquiries per day over the last 30 Dili days, stacked by department. */
export function InquiryTrendChart({ data }: { data: DayRow[] }) {
  const departments = [...new Set(data.map((d) => d.department))];
  const days = [...new Set(data.map((d) => d.day))].sort();
  const rows = days.map((day) => {
    const row: Record<string, string | number> = { day: day.slice(5) };
    for (const d of departments) row[d] = data.find((x) => x.day === day && x.department === d)?.count ?? 0;
    return row;
  });

  return (
    <div className="h-72" role="img" aria-label="Inquiries per day, stacked by department">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip {...TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => DEPARTMENT_LABEL[v] ?? v} />
          {departments.map((d, i) => (
            <Bar key={d} dataKey={d} name={d} stackId="a" fill={SERIES[i % SERIES.length]} radius={i === departments.length - 1 ? [4, 4, 0, 0] : 0} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Applications per department (last 30 days), horizontal bars. */
export function ApplicationsChart({ data }: { data: { department: string; count: number }[] }) {
  return (
    <div className="h-72" role="img" aria-label="Job applications by department">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--color-line)" />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="department" tick={AXIS} tickLine={false} axisLine={false} width={150} />
          <Tooltip {...TOOLTIP} />
          <Bar dataKey="count" name="Applications" fill="var(--color-mark-green)" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
