import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingBag,
  TrendingUp,
  Users,
  Euro,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
} from "lucide-react";

const STATS = [
  {
    label: "Total Revenue",
    value: "€24,560",
    change: "+12.5%",
    up: true,
    icon: Euro,
  },
  {
    label: "Orders",
    value: "184",
    change: "+8.2%",
    up: true,
    icon: ShoppingBag,
  },
  {
    label: "Customers",
    value: "1,204",
    change: "+3.1%",
    up: true,
    icon: Users,
  },
  {
    label: "Avg. Order Value",
    value: "€133",
    change: "-2.4%",
    up: false,
    icon: TrendingUp,
  },
];

const RECENT_ORDERS = [
  { id: "#ORD-1042", customer: "Maria S.", config: "PAX 3×236cm, Mirror", amount: "€649", status: "Paid", date: "Today, 14:22" },
  { id: "#ORD-1041", customer: "Thomas B.", config: "PAX 2×201cm, White", amount: "€312", status: "Pending", date: "Today, 11:05" },
  { id: "#ORD-1040", customer: "Anna K.", config: "PAX Corner + 2 frames", amount: "€920", status: "Paid", date: "Yesterday" },
  { id: "#ORD-1039", customer: "Luka R.", config: "PAX 1×236cm, Oak", amount: "€198", status: "Shipped", date: "Yesterday" },
  { id: "#ORD-1038", customer: "Elena P.", config: "PAX 2×201cm, Beige", amount: "€445", status: "Paid", date: "2 days ago" },
];

const STATUS_COLORS: Record<string, string> = {
  Paid: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400",
  Pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400",
  Shipped: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400",
};

export default function AdminDashboard() {
  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Welcome back — here's what's happening today.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {STATS.map(({ label, value, change, up, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-2xl font-bold mt-1">{value}</p>
                  <div
                    className={`flex items-center gap-1 mt-1 text-xs font-medium ${
                      up ? "text-green-600 dark:text-green-400" : "text-red-500 dark:text-red-400"
                    }`}
                  >
                    {up ? (
                      <ArrowUpRight className="h-3 w-3" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" />
                    )}
                    {change} vs last month
                  </div>
                </div>
                <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent orders */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Recent Orders
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-muted-foreground">Order</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Customer</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Configuration</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {RECENT_ORDERS.map((order) => (
                  <tr key={order.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-6 py-3 font-mono text-xs text-muted-foreground">{order.id}</td>
                    <td className="px-4 py-3 font-medium">{order.customer}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{order.config}</td>
                    <td className="px-4 py-3 font-semibold">{order.amount}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[order.status]}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs hidden lg:table-cell">{order.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
