import { useState } from 'react';
import CartSidebar from '../CartSidebar';
import { Button } from '@/components/ui/button';

// todo: remove mock functionality
const mockCartItems = [
  {
    id: '1',
    quantity: 1,
    product: {
      id: 'p1',
      productType: 'wardrobe' as const,
      size: { width: 150, height: 200, depth: 60 },
      components: [
        { id: 'c1', type: 'shelf' as const, name: 'Shelf', price: 15 },
        { id: 'c2', type: 'drawer' as const, name: 'Drawer Unit', price: 45 },
      ],
      basePrice: 399,
      totalPrice: 459,
    },
  },
  {
    id: '2',
    quantity: 1,
    product: {
      id: 'p2',
      productType: 'kallax' as const,
      size: { cols: 2, rows: 4 },
      components: [
        { id: 'c3', type: 'kallax-door' as const, name: 'Door Insert', price: 20 },
      ],
      basePrice: 129,
      totalPrice: 149,
    },
  },
];

export default function CartSidebarExample() {
  const [isOpen, setIsOpen] = useState(true);
  
  return (
    <div>
      <Button onClick={() => setIsOpen(true)}>Open Cart</Button>
      <CartSidebar 
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        items={mockCartItems}
        onRemoveItem={(id) => console.log('Remove item:', id)}
        onCheckout={() => console.log('Checkout clicked')}
      />
    </div>
  );
}
