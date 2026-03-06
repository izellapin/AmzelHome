import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Order, OrderStatus } from "@shared/schema";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending:   "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400",
  paid:      "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400",
  fulfilled: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400",
};

const ALL_STATUSES: OrderStatus[] = ["pending", "paid", "fulfilled", "cancelled"];

const SELECT_CLS = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function fmt(date: Date | string) {
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ─── Order detail dialog ──────────────────────────────────────────────────────

function OrderDetail({
  order,
  open,
  onClose,
  onStatusChange,
}: {
  order: Order;
  open: boolean;
  onClose: () => void;
  onStatusChange: (status: OrderStatus) => void;
}) {
  const { shippingAddress: addr } = order;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Order Details</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Order ID</p>
              <p className="font-mono text-xs mt-0.5">{order.id}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Date</p>
              <p className="mt-0.5">{fmt(order.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-semibold mt-0.5">€{order.totalEur.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Customer</p>
              <p className="mt-0.5">{order.customerEmail}</p>
            </div>
          </div>

          <div className="border rounded-lg p-3 bg-muted/30">
            <p className="text-xs text-muted-foreground mb-1">Shipping address</p>
            <p>{addr.firstName} {addr.lastName}</p>
            <p>{addr.address}</p>
            <p>{addr.city} {addr.postcode}</p>
            <p>{addr.country}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">Update status</p>
            <select
              className={SELECT_CLS}
              value={order.status}
              onChange={e => onStatusChange(e.target.value as OrderStatus)}
            >
              {ALL_STATUSES.map(s => (
                <option key={s} value={s} className="capitalize">{s}</option>
              ))}
            </select>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const STATUS_FILTERS = ["all", ...ALL_STATUSES] as const;

export default function AdminOrders() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const { toast } = useToast();
  const qc = useQueryClient();

  const queryKey = statusFilter === "all"
    ? ["/api/admin/orders"]
    : [`/api/admin/orders?status=${statusFilter}`];

  const { data, isLoading, isError, refetch } = useQuery<{ data: Order[]; meta: { total: number } }>({
    queryKey,
    queryFn: async () => {
      const url = statusFilter === "all" ? "/api/admin/orders" : `/api/admin/orders?status=${statusFilter}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load orders");
      return res.json();
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      apiRequest("PUT", `/api/admin/orders/${id}/status`, { status }).then(r => r.json()),
    onSuccess: (_, { id, status }) => {
      qc.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      setSelectedOrder(o => o?.id === id ? { ...o, status } : o);
      toast({ title: "Status updated" });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const orders = data?.data ?? [];

  const filtered = orders.filter(o => {
    if (!search) return true;
    const s = search.toLowerCase();
    return o.id.toLowerCase().includes(s) || o.customerEmail.toLowerCase().includes(s);
  });

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">Orders</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{data?.meta.total ?? 0} total orders</p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-9"
            placeholder="Search by order ID or email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {STATUS_FILTERS.map(f => (
            <Button
              key={f}
              variant={statusFilter === f ? "default" : "outline"}
              size="sm"
              className="capitalize"
              onClick={() => setStatusFilter(f)}
            >
              {f}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 flex flex-col gap-3">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : isError ? (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
              Failed to load orders. <button className="underline" onClick={() => refetch()}>Retry</button>
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground">Order ID</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Customer</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Total</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground hidden lg:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground text-sm">
                        {orders.length === 0 ? "No orders yet." : "No orders match your search."}
                      </td>
                    </tr>
                  ) : filtered.map(order => (
                    <tr
                      key={order.id}
                      className={cn(
                        "hover:bg-muted/30 transition-colors cursor-pointer",
                        order.status === "cancelled" && "line-through opacity-50"
                      )}
                      onClick={() => setSelectedOrder(order)}
                    >
                      <td className="px-6 py-3 font-mono text-xs text-muted-foreground">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{order.shippingAddress.firstName} {order.shippingAddress.lastName}</p>
                        <p className="text-xs text-muted-foreground">{order.customerEmail}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">€{order.totalEur.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize", STATUS_COLORS[order.status])}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs hidden lg:table-cell">
                        {fmt(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedOrder && (
        <OrderDetail
          order={selectedOrder}
          open={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={status => updateStatus.mutate({ id: selectedOrder.id, status })}
        />
      )}
    </div>
  );
}
