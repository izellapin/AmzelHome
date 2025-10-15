import CorpSelector from '../CorpSelector';

export default function CorpSelectorExample() {
  return (
    <CorpSelector 
      onAddCorp={(dimensions, price) => console.log('Add corp:', dimensions, price)} 
    />
  );
}
