import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import Header from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { ShippingAddress } from "@shared/schema";

// Stripe publishable key — falls back to undefined (payment form still renders for data collection)
const stripePromise = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string)
  : null;

// ─── Payment form (inside Elements provider) ──────────────────────────────────

function PaymentForm({
  orderId,
  hasStripe,
}: {
  orderId: string;
  hasStripe: boolean;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/order-confirmation?orderId=${orderId}`,
      },
    });
    if (error) {
      toast({ title: "Payment failed", description: error.message, variant: "destructive" });
      setSubmitting(false);
    }
    // On success, Stripe redirects to return_url automatically
  }

  if (!hasStripe) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground bg-muted rounded-lg p-4">
          Stripe is not configured. In production, enter your <code>VITE_STRIPE_PUBLISHABLE_KEY</code> to enable real payments.
        </p>
        <Button
          className="w-full"
          size="lg"
          onClick={() => setLocation(`/order-confirmation?orderId=${orderId}`)}
        >
          Simulate successful payment
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handlePay} className="flex flex-col gap-4">
      <PaymentElement />
      <Button type="submit" className="w-full" size="lg" disabled={submitting || !stripe}>
        {submitting ? "Processing…" : "Pay now"}
      </Button>
    </form>
  );
}

// ─── Checkout page ────────────────────────────────────────────────────────────

export default function Checkout() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();

  const params = new URLSearchParams(search);
  const configId = params.get("config");
  const totalFromParam = parseFloat(params.get("total") ?? "0");

  // Redirect if no config
  useEffect(() => {
    if (!configId) {
      toast({ title: "No configuration found", description: "Please configure a wardrobe first." });
      setLocation("/configure/wardrobe");
    }
  }, [configId, setLocation, toast]);

  // Form state
  const [form, setForm] = useState<ShippingAddress & { email: string }>({
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    postcode: "",
    country: "",
    email: "",
  });

  const [formStep, setFormStep] = useState<"address" | "payment">("address");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function setField(key: keyof typeof form, value: string) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function validateAddress(): boolean {
    return !!(form.firstName && form.lastName && form.email && form.address && form.city && form.postcode && form.country);
  }

  async function handleContinueToPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!validateAddress()) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const res = await apiRequest("POST", "/api/orders", {
        configurationId: configId,
        totalEur: totalFromParam || 0,
        customerEmail: form.email,
        shippingAddress: {
          firstName: form.firstName,
          lastName: form.lastName,
          address: form.address,
          city: form.city,
          postcode: form.postcode,
          country: form.country,
        },
      });
      const json = await res.json() as { data: { orderId: string; clientSecret: string | null } };
      setOrderId(json.data.orderId);
      setClientSecret(json.data.clientSecret);
      setFormStep("payment");
    } catch (err) {
      toast({ title: "Could not create order", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  }

  if (!configId) return null;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Button variant="ghost" onClick={() => window.history.back()} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>

        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold mb-2">Checkout</h1>
          {totalFromParam > 0 && (
            <p className="text-muted-foreground mb-8">Total: <span className="font-semibold text-foreground">€{totalFromParam.toFixed(2)}</span></p>
          )}

          {formStep === "address" && (
            <form onSubmit={handleContinueToPayment} className="flex flex-col gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Shipping Information</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="firstName" className="text-xs">First name *</Label>
                      <Input id="firstName" required value={form.firstName} onChange={e => setField("firstName", e.target.value)} data-testid="input-first-name" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="lastName" className="text-xs">Last name *</Label>
                      <Input id="lastName" required value={form.lastName} onChange={e => setField("lastName", e.target.value)} data-testid="input-last-name" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="email" className="text-xs">Email *</Label>
                    <Input id="email" type="email" required value={form.email} onChange={e => setField("email", e.target.value)} data-testid="input-email" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="address" className="text-xs">Address *</Label>
                    <Input id="address" required value={form.address} onChange={e => setField("address", e.target.value)} data-testid="input-address" />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="city" className="text-xs">City *</Label>
                      <Input id="city" required value={form.city} onChange={e => setField("city", e.target.value)} data-testid="input-city" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="postcode" className="text-xs">Postcode *</Label>
                      <Input id="postcode" required value={form.postcode} onChange={e => setField("postcode", e.target.value)} data-testid="input-zip" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="country" className="text-xs">Country *</Label>
                      <Input id="country" required value={form.country} onChange={e => setField("country", e.target.value)} data-testid="input-state" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Button type="submit" size="lg" className="w-full" disabled={creating} data-testid="button-place-order">
                {creating ? "Processing…" : "Continue to payment"}
              </Button>
            </form>
          )}

          {formStep === "payment" && orderId && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Payment
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stripePromise && clientSecret ? (
                  <Elements stripe={stripePromise} options={{ clientSecret }}>
                    <PaymentForm orderId={orderId} hasStripe={true} />
                  </Elements>
                ) : (
                  <PaymentForm orderId={orderId} hasStripe={false} />
                )}
                <div className="flex items-center gap-1.5 mt-4 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Payments secured by Stripe</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
