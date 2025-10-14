import KallaxConfigurator from '../KallaxConfigurator';

export default function KallaxConfiguratorExample() {
  return (
    <KallaxConfigurator 
      onAddToCart={(config) => console.log('Add to cart:', config)} 
    />
  );
}
