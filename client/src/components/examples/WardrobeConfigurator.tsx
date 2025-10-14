import WardrobeConfigurator from '../WardrobeConfigurator';

export default function WardrobeConfiguratorExample() {
  return (
    <WardrobeConfigurator 
      onAddToCart={(config) => console.log('Add to cart:', config)} 
    />
  );
}
