import { useSearch, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Home } from "lucide-react";
import type { Order } from "@shared/schema";

export default function OrderConfirmation() {
  const search = useSearch();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(search);
  const orderId = params.get("orderId");

  const { data, isLoading, isError } = useQuery<{ data: Order }>({
    queryKey: [`/api/orders/${orderId}`],
    enabled: !!orderId,
  });

  const order = data?.data;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-lg mx-auto text-center">
          {isLoading ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-16 w-16 rounded-full mx-auto" />
              <Skeleton className="h-8 w-48 mx-auto" />
              <Skeleton className="h-4 w-64 mx-auto" />
            </div>
          ) : isError || !order ? (
            <>
              <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-6" />
              <h1 className="text-3xl font-bold mb-2">Order Placed!</h1>
              <p className="text-muted-foreground mb-8">
                Your order has been confirmed. You'll receive a confirmation email shortly.
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-6" />
              <h1 className="text-3xl font-bold mb-2">Order Confirmed!</h1>
              <p className="text-muted-foreground mb-8">
                Thank you, {order.shippingAddress.firstName}! A confirmation has been sent to <strong>{order.customerEmail}</strong>.
              </p>

              <Card className="text-left mb-8">
                <CardHeader>
                  <CardTitle className="text-base">Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Order ID</span>
                    <span className="font-mono text-xs">{order.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status</span>
                    <span className="capitalize font-medium">{order.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-semibold">€{order.totalEur.toFixed(2)}</span>
                  </div>
                  <div className="border-t pt-3 mt-1">
                    <p className="text-muted-foreground text-xs mb-1">Shipping to</p>
                    <p>{order.shippingAddress.firstName} {order.shippingAddress.lastName}</p>
                    <p className="text-muted-foreground">{order.shippingAddress.address}</p>
                    <p className="text-muted-foreground">{order.shippingAddress.city} {order.shippingAddress.postcode}</p>
                    <p className="text-muted-foreground">{order.shippingAddress.country}</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3 border-t pt-3">
                    We'll be in touch within 3 business days to arrange delivery.
                  </p>
                </CardContent>
              </Card>
            </>
          )}

          <Button onClick={() => setLocation("/")} className="gap-2">
            <Home className="h-4 w-4" />
            Back to home
          </Button>
        </div>
      </div>
    </div>
  );
}
