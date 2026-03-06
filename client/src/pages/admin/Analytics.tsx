import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const MONTHLY = [
  { month: "Oct", revenue: 14200, orders: 98 },
  { month: "Nov", revenue: 18400, orders: 124 },
  { month: "Dec", revenue: 22100, orders: 156 },
  { month: "Jan", revenue: 17800, orders: 118 },
  { month: "Feb", revenue: 21300, orders: 142 },
  { month: "Mar", revenue: 24560, orders: 184 },
];

const TOP_CONFIGS = [
  { name: "PAX 2×201cm + White doors", orders: 48, revenue: "€14,976" },
  { name: "PAX 3×236cm + Mirror doors", orders: 31, revenue: "€20,119" },
  { name: "PAX Corner + 2 frames", orders: 22, revenue: "€20,240" },
  { name: "PAX 1×236cm + Oak doors", orders: 19, revenue: "€3,762" },
  { name: "PAX 4×201cm + Black doors", orders: 12, revenue: "€13,440" },
];

const maxRevenue = Math.max(...MONTHLY.map((m) => m.revenue));

export default function AdminAnalytics() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Last 6 months performance overview
        </p>
      </div>

      {/* Revenue bar chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Monthly Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3 h-40">
            {MONTHLY.map((m) => {
              const height = Math.round((m.revenue / maxRevenue) * 100);
              const isLatest = m.month === "Mar";
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">
                    €{(m.revenue / 1000).toFixed(0)}k
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      isLatest ? "bg-primary" : "bg-muted-foreground/20"
                    }`}
                    style={{ height: `${height}%` }}
                  />
                  <span className="text-xs text-muted-foreground">{m.month}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Orders chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Monthly Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {MONTHLY.map((m, i) => {
                const prev = MONTHLY[i - 1];
                const trend = prev
                  ? m.orders > prev.orders
                    ? "up"
                    : m.orders < prev.orders
                    ? "down"
                    : "flat"
                  : "flat";
                return (
                  <div key={m.month} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-6">{m.month}</span>
                    <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary/70"
                        style={{ width: `${(m.orders / 200) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium w-8 text-right">{m.orders}</span>
                    {trend === "up" && <TrendingUp className="h-3 w-3 text-green-500" />}
                    {trend === "down" && <TrendingDown className="h-3 w-3 text-red-500" />}
                    {trend === "flat" && <Minus className="h-3 w-3 text-muted-foreground" />}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Top configurations */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Top Configurations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {TOP_CONFIGS.map((c, i) => (
                <div key={c.name} className="flex items-start gap-3">
                  <span className="text-xs font-bold text-muted-foreground w-4 mt-0.5">
                    {i + 1}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.orders} orders</p>
                  </div>
                  <span className="text-sm font-semibold shrink-0">{c.revenue}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
