import { Card, CardContent } from "@/components/ui/card";
import { Box, Sliders, ShoppingCart } from "lucide-react";

export default function HowItWorks() {
  const steps = [
    {
      icon: Box,
      title: "Choose Your Product",
      description: "Select your PAX wardrobe frames, doors, handles, and interior fittings"
    },
    {
      icon: Sliders,
      title: "Customize & Configure",
      description: "Pick dimensions, add components, and see live preview"
    },
    {
      icon: ShoppingCart,
      title: "Order & Enjoy",
      description: "Add to cart, checkout, and we'll deliver to your door"
    }
  ];

  return (
    <section className="py-16 bg-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">How It Works</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Three simple steps to your perfect storage solution
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {steps.map((step, idx) => (
            <Card key={idx} className="text-center">
              <CardContent className="pt-8 pb-6">
                <div className="w-16 h-16 mx-auto mb-4 bg-primary rounded-full flex items-center justify-center">
                  <step.icon className="h-8 w-8 text-primary-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                <p className="text-muted-foreground">{step.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
