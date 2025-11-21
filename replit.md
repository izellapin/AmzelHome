# Amzel - PAX Wardrobe Configurator

A furniture configurator web application inspired by IKEA's PAX wardrobes, built with React, TypeScript, and Three.js.

## Overview

Amzel allows users to design custom PAX-style wardrobes through an interactive configurator with:
- **Gated build steps**: Frames → Doors → Handles → Interiors
- **Multiple frame types**: Regular frames (50/75/100cm) and corner frames
- **Real-time 3D preview**: Three.js visualization with realistic materials
- **Interior customization**: Shelves, drawers, rails, and baskets with Y-axis positioning
- **Live pricing**: Real-time price calculation for all components

## Project Structure

### Frontend (`client/`)
- **Pages**:
  - `Home.tsx` - Landing page with hero and product information
  - `ConfigureWardrobe.tsx` - Main configurator page
  - `Checkout.tsx` - Shopping cart and checkout

- **Components**:
  - `PaxConfigurator.tsx` - Main configurator orchestrator
  - `FramesPanel.tsx` - Frame selection (regular and corner)
  - `DoorsPanel.tsx` - Door configuration
  - `HandlesPanel.tsx` - Handle selection  
  - `InteriorsPanel.tsx` - Interior component placement
  - `Scene3D.tsx` - Three.js 3D visualization
  - `CartContext.tsx` - Global cart state management

### Shared Types (`shared/`)
- `schema.ts` - TypeScript types for frames, doors, handles, interiors
- `pricing.ts` - Pricing calculations for all components
- `buildState.ts` - State management utilities and gating logic

## Features

### Build Steps (Gated Flow)
1. **Frames** - Always accessible
   - Regular frames: 50cm, 75cm, 100cm widths
   - Corner frames: Left or right orientation
   - Dimensions: Heights (201/236cm), Depths (35/58cm)
   - Colors: White, Beige, Gray

2. **Doors** - Enabled after adding ≥1 frame
   - Types: Hinged, Sliding
   - Styles: Plain, Mirror, Glass
   - Panel widths: 50cm, 75cm, 100cm
   - Only available for regular frames

3. **Handles** - Enabled after adding ≥1 door
   - Types: Metal ($8), Leather ($15), Integrated (free)
   - Colors: Silver, Black, Brass, Leather

4. **Interiors** - Enabled after adding ≥1 frame
   - Components: Shelf ($10), Drawer ($30), Rail ($20), Basket ($25)
   - Y-axis positioning with 3.2cm snapping
   - Per-frame editing with vertical ruler

### Frame Types

**Regular Frames**:
- Widths: 50cm, 75cm, 100cm
- Heights: 201cm or 236cm  
- Depths: 35cm or 58cm
- Pricing: $199-$359 depending on dimensions

**Corner Frames**:
- Orientation: Left or right (one per orientation max)
- Heights: 201cm or 236cm
- Depths: 35cm or 58cm (depth × depth footprint)
- Pricing: $349-$409
- Cannot have doors (open shelving only)
- Consumes depth value in total width calculation

### 3D Visualization

Built with React Three Fiber (R3F):
- **Photorealistic rendering**: ACES Filmic tone mapping for cinematic quality
- **Real-world scale**: 1 unit = 1cm for accurate proportions
- **Advanced lighting**: Showroom-quality setup with:
  - DirectionalLight from top-right with 2048 shadow map
  - HemisphereLight for ambient fill
  - Soft shadows on all meshes
  - Daylight color temperature (≈5500K)
- **PBR Materials**:
  - White (#f4f4f4): roughness 0.4, metalness 0.05
  - Beige (#e0d4b8): roughness 0.5
  - Gray (#a6a6a6): roughness 0.5
  - Mirror doors: metalness 1.0, roughness 0.05, envMapIntensity 1.5
  - Glass doors: transmission 0.8, opacity 0.4 (meshPhysicalMaterial)
- **Environment**:
  - Procedural oak wood floor with grain patterns and subtle reflections
  - Light gray wall (#d8d8d8)
  - Apartment HDR environment for realistic ambient lighting
- **Postprocessing effects**:
  - SSAO (Screen Space Ambient Occlusion) for contact depth
  - Bloom for reflective surfaces
- **Smooth animations**:
  - Frames slide in from above with fade-in effect
  - Camera smoothly zooms to selected frames
  - Soft blue outline glow on selection
- **Camera controls**:
  - Auto-framing based on total wardrobe width
  - OrbitControls limited to front and upper angles
  - No full 360° rotation (wall prevents back view)
- **Accurate geometry**:
  - All panels 1.8cm thick (realistic panel thickness)
  - Correct frame dimensions (50/75/100cm widths, 201/236cm heights, 35/58cm depths)

### Validation Rules

- All frames in a run must have matching height and depth
- Corner frames can only be placed at left or right ends
- Deleting a frame cascades to remove its doors, handles, and interiors
- Interior components must match parent frame dimensions

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **3D Graphics**: React Three Fiber (@react-three/fiber v8.17)
  - @react-three/drei v9.114 (helpers and abstractions)
  - @react-three/postprocessing v2.16 (SSAO, Bloom)
  - @react-spring/three v9.7 (smooth animations)
- **Routing**: Wouter
- **Forms**: React Hook Form + Zod validation
- **UI Components**: Shadcn/ui + Radix UI  
- **State**: React Context API
- **Styling**: Tailwind CSS
- **Build**: Vite
- **Backend**: Express (for future API integration)

## Getting Started

The app runs automatically with:
```bash
npm run dev
```

Access at: http://localhost:5000

## Pricing Structure

### Frames
- 50cm: $199-$259
- 75cm: $249-$309
- 100cm: $299-$359
- Corner: $349-$409

### Doors
- Plain: $55-$110
- Mirror: $85-$150
- Glass: $95-$165

### Handles
- Metal: $8
- Leather: $15
- Integrated: Free

### Interiors
- Shelf: $10
- Drawer: $30
- Rail: $20
- Basket: $25

## Design

The application follows an IKEA-inspired minimalist aesthetic:
- Color palette: Deep blue primary (#1e3a5f), Terracotta accent (#d4693c)
- Typography: Inter font family
- Clean, spacious layouts with clear visual hierarchy
- Responsive design for desktop and mobile

## Current Status

✅ Complete PAX configurator with gated steps
✅ Regular and corner frame support
✅ **Photorealistic vanilla Three.js 3D visualization** (IKEA PAX planner quality)
  ✅ ACES Filmic tone mapping
  ✅ Soft shadows with 2048 shadow map
  ✅ SSAO and Bloom postprocessing
  ✅ PBR materials (white, beige, gray, mirror, glass)
  ✅ Procedural oak floor with reflections
  ✅ Smooth animations (slide-in, fade-in, camera zoom)
  ✅ Real-world scale (1 unit = 1cm)
✅ **2D Grid Layout System** - Full drag-and-drop
  ✅ Frames can be positioned both horizontally (X) and vertically (Y)
  ✅ Auto-stacking frames into rows when row exceeds 300cm
  ✅ Frame rotation based on corner position (-90° left of corner, +90° right of corner)
  ✅ Smart slot calculation accounting for corner frame geometry
  ✅ Ghost preview shows final position and rotation during drag
✅ Interior component positioning
✅ Real-time pricing
✅ Shopping cart integration
✅ Responsive design

## Future Enhancements

- IKEA-style UX flow (depth/height/color first, then width cards with drag-and-drop placement)
- Stripe payment integration
- User accounts and saved configurations
- Backend API for persistence
- Enhanced interior editor with drag-and-drop Y-axis positioning
- More interior component types (glass shelves, shoe racks, trouser hangers)
- Handle visualization in 3D scene
