import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Grid3x3, Box } from "lucide-react";
import wardrobeImage from "@assets/stock_images/modern_minimalist_or_3b7fcbbf.jpg";
import kallaxImage from "@assets/stock_images/clean_white_kallax_s_6400fa7c.jpg";

interface ProductSelectorProps {
  onSelectProduct: (type: 'wardrobe' | 'kallax') => void;
}

export default function ProductSelector({ onSelectProduct }: ProductSelectorProps) {
  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Choose Your Product</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Select the type of furniture you want to configure
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          <Card className="overflow-hidden hover-elevate transition-all cursor-pointer" onClick={() => onSelectProduct('wardrobe')} data-testid="card-product-wardrobe">
            <div className="h-48 overflow-hidden">
              <img src={wardrobeImage} alt="Wardrobe" className="w-full h-full object-cover" />
            </div>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Box className="h-6 w-6 text-primary" />
                Wardrobe Configurator
              </CardTitle>
              <CardDescription>
                Design your perfect wardrobe with customizable dimensions and interior components
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" data-testid="button-configure-wardrobe">
                Configure Wardrobe
              </Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden hover-elevate transition-all cursor-pointer" onClick={() => onSelectProduct('kallax')} data-testid="card-product-kallax">
            <div className="h-48 overflow-hidden">
              <img src={kallaxImage} alt="KALLAX Shelving" className="w-full h-full object-cover" />
            </div>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Grid3x3 className="h-6 w-6 text-primary" />
                KALLAX Configurator
              </CardTitle>
              <CardDescription>
                Create your ideal shelving unit with flexible grid sizes and insert options
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" data-testid="button-configure-kallax">
                Configure KALLAX
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
