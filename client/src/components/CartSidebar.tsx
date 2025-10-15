import { X, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import type { CartItem, WardrobeConfiguration } from "@shared/schema";

interface CartSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onRemoveItem?: (id: string) => void;
  onCheckout?: () => void;
}

export default function CartSidebar({ isOpen, onClose, items, onRemoveItem, onCheckout }: CartSidebarProps) {
  const subtotal = items.reduce((sum, item) => sum + item.product.totalPrice * item.quantity, 0);

  if (!isOpen) return null;

  const renderProductDescription = (product: CartItem['product']) => {
    if (product.productType === 'wardrobe') {
      const config = product.configuration as WardrobeConfiguration;
      const corpsCount = config.corps.length;
      const componentsCount = config.components.length;
      return `${corpsCount} corp(s), ${componentsCount} component(s)`;
    } else {
      const config = product.configuration as { size: any; components: any[] };
      return `${config.size.cols}×${config.size.rows} grid`;
    }
  };

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={onClose}
      />
      <div className="fixed right-0 top-0 h-full w-full sm:w-96 bg-background border-l shadow-2xl z-50 flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">Shopping Cart</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            data-testid="button-close-cart"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <ShoppingBag className="h-16 w-16 text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">Your cart is empty</p>
              <p className="text-sm text-muted-foreground">Start configuring to add items</p>
            </div>
          ) : (
            items.map((item, idx) => (
              <Card key={item.id} data-testid={`cart-item-${idx}`}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <h3 className="font-medium capitalize mb-1">
                        {item.product.productType}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {renderProductDescription(item.product)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onRemoveItem?.(item.id)}
                      data-testid={`button-remove-item-${idx}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {item.product.productType === 'wardrobe' && (
                    <div className="mb-3">
                      <p className="text-xs text-muted-foreground mb-2">Configuration:</p>
                      <div className="flex flex-wrap gap-1">
                        {(item.product.configuration as WardrobeConfiguration).corps.map((corp, corpIdx) => (
                          <Badge key={`${corp.id}-${corpIdx}`} variant="secondary" className="text-xs">
                            {corp.dimensions.type === 'corner' ? 'Corner' : `${corp.dimensions.width}cm`}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Qty: {item.quantity}</span>
                    <span className="font-semibold">${item.product.totalPrice}</span>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t p-6 space-y-4 bg-card">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">${subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="font-medium">Free</span>
              </div>
            </div>
            <Separator />
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span data-testid="text-cart-total">${subtotal}</span>
            </div>
            <Button 
              className="w-full" 
              size="lg"
              onClick={onCheckout}
              data-testid="button-checkout"
            >
              Checkout
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
