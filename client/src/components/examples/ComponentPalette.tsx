import ComponentPalette from '../ComponentPalette';

export default function ComponentPaletteExample() {
  return (
    <ComponentPalette 
      onStartDrag={(comp) => console.log('Drag started:', comp)}
      selectedCorpId="example-corp"
    />
  );
}
