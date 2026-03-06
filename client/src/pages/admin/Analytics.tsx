import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface MonthlyData {
  month: string;
  revenue: number;
  orders: number;
}

interface TopConfig {
  name: string;
  orders: number;
  revenue: string;
}

interface AnalyticsData {
  monthly: MonthlyData[];
  topConfigurations: TopConfig[];
}

export default function AdminAnalytics() {
  const { data, isLoading, isError } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/analytics"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/analytics");
      const json = await res.json() as { data: AnalyticsData };
      return json.data;
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <div>
          <h1 className="text-xl font-semibold">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Performance overview</p>
        </div>
        <Skeleton className="h-52 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-xl font-semibold">Analytics</h1>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <p>Failed to load analytics. Please refresh the page.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const monthly = data?.monthly ?? [];
  const topConfigurations = data?.topConfigurations ?? [];
  const maxRevenue = monthly.length > 0 ? Math.max(...monthly.map(m => m.revenue)) : 1;
  const maxOrders = monthly.length > 0 ? Math.max(...monthly.map(m => m.orders)) : 1;
  const isEmpty = monthly.length === 0 && topConfigurations.length === 0;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Performance overview</p>
      </div>

      {isEmpty ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">No orders yet. Analytics will appear once orders are placed.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Revenue bar chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Monthly Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3 h-40">
                {monthly.map((m, i) => {
                  const height = Math.round((m.revenue / maxRevenue) * 100);
                  const isLatest = i === monthly.length - 1;
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted-foreground">
                        €{m.revenue >= 1000 ? `${(m.revenue / 1000).toFixed(0)}k` : m.revenue.toFixed(0)}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${isLatest ? "bg-primary" : "bg-muted-foreground/20"}`}
                        style={{ height: `${Math.max(height, 2)}%` }}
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
                  {monthly.map((m, i) => {
                    const prev = monthly[i - 1];
                    const trend = prev
                      ? m.orders > prev.orders ? "up" : m.orders < prev.orders ? "down" : "flat"
                      : "flat";
                    return (
                      <div key={m.month} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-12 shrink-0">{m.month}</span>
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary/70"
                            style={{ width: `${Math.round((m.orders / maxOrders) * 100)}%` }}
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
                {topConfigurations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No configuration data yet.</p>
                ) : (
                  <div className="space-y-3">
                    {topConfigurations.map((c, i) => (
                      <div key={c.name} className="flex items-start gap-3">
                        <span className="text-xs font-bold text-muted-foreground w-4 mt-0.5">{i + 1}.</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c.orders} order{c.orders !== 1 ? 's' : ''}</p>
                        </div>
                        <span className="text-sm font-semibold shrink-0">{c.revenue}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
