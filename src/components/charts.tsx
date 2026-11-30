"use client";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";
import { brl, num } from "@/lib/metrics";

export const PALETTE = ["#B76E79", "#C9A97A", "#2A2427", "#DFA49C", "#8C9A8B", "#E3CBA4"];
const axis = { fontSize: 11, fill: "#6B6064" };
const tooltipStyle = { borderRadius: 12, border: "1px solid #F4DAD6", fontSize: 12, boxShadow: "0 8px 24px -12px rgba(183,110,121,.3)" };

const compactBRL = (v: number) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : `R$ ${Math.round(v)}`);

export function SalesChart({ data }: { data: { label: string; revenue: number; orders: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B76E79" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#B76E79" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#F7EFE2" vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={compactBRL} width={70} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n === "revenue" ? [brl(Number(v)), "Vendas"] : [num(Number(v)), "Pedidos"])} />
        <Area type="monotone" dataKey="revenue" stroke="#B76E79" strokeWidth={2} fill="url(#rev)" dot={data.length < 4} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function InstagramChart({ data }: { data: { label: string; followers: number | null; views: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#F7EFE2" vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis yAxisId="f" tick={axis} tickLine={false} axisLine={false} domain={["dataMin - 20", "dataMax + 20"]} width={50} tickFormatter={(v) => num(Math.round(v))} />
        <YAxis yAxisId="v" orientation="right" tick={axis} tickLine={false} axisLine={false} width={50} tickFormatter={(v) => num(v)} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [num(Number(v)), n === "followers" ? "Seguidores" : "Visualizações"]} />
        <Legend formatter={(v) => (v === "followers" ? "Seguidores" : "Visualizações")} wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="f" type="monotone" dataKey="followers" stroke="#B76E79" strokeWidth={2} dot={false} connectNulls />
        <Line yAxisId="v" type="monotone" dataKey="views" stroke="#C9A97A" strokeWidth={1.5} dot={false} strokeDasharray="4 3" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CampaignsChart({ data }: { data: { name: string; revenue: number; spend: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#F7EFE2" vertical={false} />
        <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + "…" : v)} />
        <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={compactBRL} width={70} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [brl(Number(v)), n === "revenue" ? "Receita" : "Investimento"]} />
        <Legend formatter={(v) => (v === "revenue" ? "Receita" : "Investimento")} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="revenue" fill="#B76E79" radius={[6, 6, 0, 0]} />
        <Bar dataKey="spend" fill="#E3CBA4" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function OriginChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0">
          <PieChart width={192} height={192}>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">
              {data.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${num(Number(v))} clientes`, ""]} />
          </PieChart>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ink-soft">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
              {d.name}
            </span>
            <span className="font-medium text-ink">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
