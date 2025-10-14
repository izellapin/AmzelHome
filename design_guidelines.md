# Amzel Furniture Configurator - Design Guidelines

## Design Approach
**Reference-Based: IKEA-Inspired Minimalism**
Drawing from IKEA's clean, functional aesthetic while creating a unique identity for Amzel. Focus on Scandinavian simplicity, intuitive interactions, and user confidence throughout the configuration journey.

**Core Principles:**
- Clarity over decoration
- Progressive disclosure of options
- Visual feedback at every interaction
- Seamless product-to-cart flow

---

## Color Palette

**Light Mode:**
- Primary: 210 100% 45% (Deep blue - trust and reliability)
- Secondary: 180 25% 95% (Soft gray-blue for backgrounds)
- Accent: 25 95% 53% (Warm terracotta for CTAs - subtle departure from IKEA yellow)
- Success: 142 71% 45% (Confirmation states)
- Background: 0 0% 100% (Pure white)
- Surface: 210 20% 98% (Card backgrounds)
- Text Primary: 215 25% 15%
- Text Secondary: 215 15% 45%

**Dark Mode:**
- Primary: 210 80% 60%
- Background: 215 25% 12%
- Surface: 215 20% 16%
- Text Primary: 210 20% 95%
- Text Secondary: 210 15% 70%

---

## Typography

**Font Stack:**
- Primary: 'Inter', system-ui, sans-serif (via Google Fonts CDN)
- Headings: 'Inter', weight 600-700
- Body: 'Inter', weight 400-500

**Scale:**
- Hero/H1: text-4xl md:text-5xl font-bold
- H2: text-3xl md:text-4xl font-semibold
- H3: text-2xl font-semibold
- H4: text-xl font-medium
- Body: text-base leading-relaxed
- Small: text-sm
- Micro: text-xs

---

## Layout System

**Spacing Primitives:** 
Consistent use of 4, 6, 8, 12, 16, 20, 24 (p-4, m-6, gap-8, py-12, px-16, etc.)

**Grid Structure:**
- Container: max-w-7xl mx-auto px-6 md:px-8
- Configurator area: 2-column layout (lg:grid-cols-[1fr,400px]) - preview left, controls right
- Product grid: grid-cols-1 md:grid-cols-2 gap-6
- Cart sidebar: Fixed right panel w-96

**Responsive Breakpoints:**
- Mobile-first approach
- Stack vertically on mobile, side-by-side on md+
- Configurator controls collapse to bottom sheet on mobile

---

## Component Library

### Navigation
- Fixed top navbar: bg-white/95 backdrop-blur-md shadow-sm h-16
- Logo left, product switcher center, cart icon right
- Sticky on scroll with subtle shadow transition

### Product Configurator Interface
- Split view: Live preview (2D illustration) | Control panel
- Preview area: min-h-[500px] bg-surface with centered product visualization
- Control sections: Accordion-style collapsible panels with clear labels
- Dimension selector: Button group with visual size indicators
- Component palette: Grid of draggable items with image thumbnails

### Interior Components
- Drag-and-drop items: Card-based with icon, name, price
- Drop zones: Dashed borders with hover states (border-primary)
- Active state: scale-105 shadow-lg transition
- Visual inventory: Floating toolbar showing added components count

### Shopping Cart
- Slide-out panel from right: bg-surface shadow-2xl
- Cart items: Compact cards with thumbnail, config summary, price
- Quantity controls: Minimal ± buttons
- Sticky footer: Subtotal and checkout CTA
- Empty state: Friendly illustration + "Start configuring" CTA

### Buttons
- Primary: bg-accent text-white px-6 py-3 rounded-lg font-medium
- Secondary: border-2 border-primary text-primary hover:bg-primary hover:text-white
- On images: backdrop-blur-md bg-white/20 border border-white/30
- Icon buttons: w-10 h-10 rounded-full flex items-center justify-center

### Form Elements
- Input fields: border-2 border-gray-200 rounded-lg px-4 py-3 focus:border-primary
- Select dropdowns: Custom styled with chevron icon
- Radio/Checkbox: Accent color with smooth transitions
- Dark mode: Maintain visibility with adjusted border colors

### Cards & Surfaces
- Product cards: bg-surface rounded-xl p-6 shadow-sm hover:shadow-md
- Elevation: shadow-sm (default) → shadow-md (hover) → shadow-lg (active)
- Configurator panels: Rounded corners (rounded-xl), subtle borders

---

## Images

**Hero Section:**
- Large hero image showing lifestyle shot of organized wardrobe/shelving
- Placement: Full-width bg image with overlay gradient (from-black/40 to-transparent)
- Content: Centered text overlay with "Design Your Perfect Storage" heading

**Product Previews:**
- 2D illustrated diagrams of wardrobes and KALLAX units (not photos)
- Component thumbnails in drag palette (64x64px icons)
- Cart item thumbnails (80x80px product illustrations)

**Lifestyle Images:**
- Feature section: 2-column grid showing real room setups
- Before/after inspiration gallery (optional secondary page)

---

## Interactions & Animations

**Configurator:**
- Drag preview: opacity-50 during drag, snap animation on drop
- Component addition: Subtle scale-in animation (scale-95 to scale-100)
- Price updates: Number counter animation for total

**Cart:**
- Slide-in: translate-x-full to translate-x-0 (300ms ease-out)
- Item addition: Brief highlight pulse on new items

**Navigation:**
- Product switcher: Smooth tab transition with sliding underline indicator
- Hover states: Gentle scale (scale-102) and shadow increase

**Performance:**
- Use CSS transforms for animations (not position changes)
- Limit to essential feedback animations
- 60fps target for all interactions

---

## Page Structure

**Landing Page:**
1. Hero section with product category selector
2. How it works (3 steps: Choose, Configure, Order)
3. Featured configurations showcase
4. Trust indicators (delivery, warranty, customer count)
5. CTA section to start configuring

**Configurator Pages:**
- Persistent header with navigation
- Main configurator interface (split view)
- Right sidebar for cart summary
- Bottom action bar: "Add to cart" + Price display

**Checkout Flow:**
- Clean, distraction-free layout
- Progress indicator (Cart → Shipping → Payment)
- Order summary panel (sticky right)
- Stripe Elements integration with matching styles

---

## Accessibility & Quality Standards

- WCAG AA compliance minimum
- Focus indicators on all interactive elements (ring-2 ring-primary/50)
- Keyboard navigation for configurator (arrow keys to move components)
- Screen reader labels for drag-drop interactions
- High contrast mode support
- Dark mode consistency across all form inputs
- Touch targets: minimum 44px for mobile

**Icon Library:** Heroicons (via CDN) for consistent minimal aesthetic