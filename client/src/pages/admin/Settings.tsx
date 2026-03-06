import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export default function AdminSettings() {
  return (
    <div className="flex flex-col gap-6 p-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage store preferences and configuration.
        </p>
      </div>

      {/* Store info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Store Information</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="store-name" className="text-xs">Store name</Label>
              <Input id="store-name" defaultValue="Amzel Home" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="currency" className="text-xs">Currency</Label>
              <Input id="currency" defaultValue="EUR (€)" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="support-email" className="text-xs">Support email</Label>
            <Input id="support-email" defaultValue="support@amzel.com" type="email" />
          </div>
          <Button size="sm" className="self-start">Save changes</Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Notifications</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {[
            { label: "New orders", desc: "Get notified when a customer places an order" },
            { label: "Low stock alerts", desc: "Receive alerts when product stock falls below threshold" },
            { label: "Weekly digest", desc: "A weekly summary of orders and revenue" },
          ].map(({ label, desc }) => (
            <div key={label} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
              <Switch defaultChecked />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Clear all orders</p>
              <p className="text-xs text-muted-foreground">Permanently delete all order data.</p>
            </div>
            <Button variant="destructive" size="sm">Clear</Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Reset store</p>
              <p className="text-xs text-muted-foreground">Reset all store settings to defaults.</p>
            </div>
            <Button variant="outline" size="sm" className="border-destructive/40 text-destructive hover:bg-destructive hover:text-destructive-foreground">
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
