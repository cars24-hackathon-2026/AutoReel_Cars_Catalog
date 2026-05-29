---
name: Velocity Glass
colors:
  surface: '#131314'
  surface-dim: '#131314'
  surface-bright: '#3a393a'
  surface-container-lowest: '#0e0e0f'
  surface-container-low: '#1c1b1c'
  surface-container: '#201f20'
  surface-container-high: '#2a2a2b'
  surface-container-highest: '#353436'
  on-surface: '#e5e2e3'
  on-surface-variant: '#c5c5d3'
  inverse-surface: '#e5e2e3'
  inverse-on-surface: '#313031'
  outline: '#8f909d'
  outline-variant: '#454652'
  surface-tint: '#bac3ff'
  primary: '#bac3ff'
  on-primary: '#11267e'
  primary-container: '#2c3e94'
  on-primary-container: '#a1afff'
  inverse-primary: '#4657ae'
  secondary: '#c6c6c7'
  on-secondary: '#2f3131'
  secondary-container: '#454747'
  on-secondary-container: '#b4b5b5'
  tertiary: '#ffb68b'
  on-tertiary: '#522300'
  tertiary-container: '#743400'
  on-tertiary-container: '#fa9e64'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dee1ff'
  primary-fixed-dim: '#bac3ff'
  on-primary-fixed: '#001159'
  on-primary-fixed-variant: '#2d3f95'
  secondary-fixed: '#e2e2e2'
  secondary-fixed-dim: '#c6c6c7'
  on-secondary-fixed: '#1a1c1c'
  on-secondary-fixed-variant: '#454747'
  tertiary-fixed: '#ffdbc8'
  tertiary-fixed-dim: '#ffb68b'
  on-tertiary-fixed: '#321300'
  on-tertiary-fixed-variant: '#743400'
  background: '#131314'
  on-background: '#e5e2e3'
  surface-variant: '#353436'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  container-padding: 24px
  gutter: 16px
  sidebar-width: 280px
  glass-blur: 24px
---

## Brand & Style

This design system establishes a high-performance, cinematic environment for AI-driven automotive video creation. By merging the precision of the automotive industry with cutting-edge **Glassmorphism**, the interface feels like a futuristic heads-up display (HUD).

The brand personality is **authoritative, high-tech, and seamless**. It targets automotive dealers and content creators who require professional output with minimal friction. The visual language relies on deep depth, ethereal blurs, and sharp accents to evoke a sense of premium quality and computational power.

**Design Principles:**
- **Optical Depth:** Use multi-layered translucency to manage information density.
- **Precision:** High-contrast typography and razor-thin borders signify technical accuracy.
- **Cinematic Atmosphere:** A dark-mode first approach that makes car photography and video content the focal point.

## Colors

The palette is strictly anchored in the brand's heritage blue, supported by a sophisticated "Deep Space" neutral scale.

- **Primary (CARS24 Blue):** Used for primary actions, progress indicators, and active states. It should often be accompanied by a subtle outer glow to maintain the glass aesthetic.
- **Surface Strategy:** The "Deep Black" (#0A0A0B) serves as the base canvas. Overlays utilize varying opacities of this black (70-85%) combined with a background blur.
- **Accents:** White is used sparingly for high-clarity text and 1px "light-leak" borders that define the edges of glass panels.
- **Functional Colors:** Success, warning, and error states should utilize desaturated versions of green and red to avoid clashing with the premium dark theme.

## Typography

This design system utilizes **Inter** for its neutral, highly legible characteristic which balances the complex glass effects. To reinforce the "high-tech" and "automotive data" feel, **JetBrains Mono** is introduced for labels, metadata, and technical readouts.

**Hierarchy Rules:**
- **Display & Headlines:** Use white (#FFFFFF) with high weight. On dark glass, a very subtle `text-shadow` can enhance legibility against busy video backgrounds.
- **Body:** Use a slightly dimmed white (rgba(255,255,255,0.85)) for better long-form reading comfort.
- **Labels:** Always in JetBrains Mono. Use for car specs (e.g., "38,200 km", "Petrol") and UI metadata to provide a functional, engineered aesthetic.

## Layout & Spacing

The layout follows a **Fixed-Fluid hybrid model**. The Sidebar and Property Panels (Car Details) are fixed-width glass drawers, while the central video canvas is fluid to maximize the creative workspace.

**Grid & Rhythm:**
- A base 4px grid system ensures alignment. 
- Elements within glass cards should use generous internal padding (min 20px) to prevent the "glass" edges from feeling cramped.
- **Gaps:** Use 16px gutters between floating glass modules to allow the background gradients or videos to peek through, reinforcing the sense of depth.

**Breakpoints:**
- **Desktop (1440px+):** Full 3-column layout (Sidebar | Video Canvas | Specs Panel).
- **Tablet (1024px):** Collapse Specs Panel into a right-hand toggle drawer.
- **Mobile (768px):** Transition to a vertical stack; Sidebar becomes a bottom navigation bar or hamburger menu.

## Elevation & Depth

Elevation in this design system is not achieved through traditional drop shadows alone, but through a combination of **Blur Density** and **Inner Glows**.

- **Level 1 (Base):** Dark canvas (#0A0A0B).
- **Level 2 (Panels):** Glass background (rgba(10,10,11,0.7)) with 20px backdrop-blur and 1px white border (10% opacity).
- **Level 3 (Modals/Popovers):** Higher blur (40px), 1px border (20% opacity), and a soft primary-color tinted outer shadow (`0 20px 40px rgba(0,0,0,0.4)`).
- **Layering:** When stacking glass on glass, increase the border opacity of the top-most layer to maintain distinct separation. Use a subtle linear gradient on the border (top-left to bottom-right) to simulate a light source.

## Shapes

The shape language is "Sophisticated-Rounded." We avoid sharp corners to maintain the premium, approachable tech feel, but we also avoid overly pill-shaped elements to keep it feeling professional.

- **Main Containers:** Use `rounded-xl` (24px) for the primary video viewport and main layout panels.
- **Component Cards:** Use `rounded-lg` (16px) for internal cards like car details or video templates.
- **Small Elements:** Buttons and input fields use a standard 8px radius to feel precise and sturdy.

## Components

### Buttons
- **Primary:** Solid CARS24 Blue with a subtle white inner-top border to simulate a glass edge. On hover, add a blue glow.
- **Secondary (Glass):** Transparent background with a 1px white border (20%). On hover, fill with 10% white.

### Glass Sidebar
- Fixed position, 100% height. 
- Background: `glass_background` with 32px blur.
- Active state: A vertical blue bar on the left edge with a soft outer glow.

### Chat & AI Bubbles
- **User:** Translucent white glass with dark text.
- **AI/System:** Translucent Deep Black glass with white text and a blue icon accent.

### Input Fields
- Dark, semi-transparent backgrounds (rgba(0,0,0,0.3)).
- 1px border that glows CARS24 Blue on focus.
- Monospaced font for numeric inputs (Price, KM).

### Video Cards
- Floating glass overlays for play/pause controls.
- Progress bars should use a dual-layer glass effect: a translucent track and a solid blue "high-performance" indicator.

### Chips
- Used for car features (e.g., "Sunroof", "Automatic").
- Style: 1px border, JetBrains Mono text, `rounded-lg`.