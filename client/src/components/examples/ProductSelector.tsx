import ProductSelector from '../ProductSelector';

export default function ProductSelectorExample() {
  return (
    <ProductSelector 
      onSelectProduct={(type) => console.log('Selected product:', type)} 
    />
  );
}
