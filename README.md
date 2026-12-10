# AKVORIX — Brand & Video Production Guidelines

> **Official Brand Identity, Color System, Typography, Logo Assets & Video Style Reference**  
> Website: https://akvorix.com · Support: `support@akvorix.com` / `akvorix.support@gmail.com`

---

## 1. Brand Identity & Positioning

- **Brand Name:** `AKVORIX` (always uppercase in logotypes and headers)
- **Tagline:** *Save Time, Cut Costs, Scale Business*
- **Category:** AI Automation Agency & Technology Solutions
- **Core Promise:** Custom AI agents, n8n workflow automation, and intelligent web/software systems that eliminate manual bottlenecks and give businesses an operational advantage.
- **Tone of Voice:** Confident, modern, engineering-first, practical, and results-driven. Avoid buzzword fluff — focus on measurable ROI, speed, and reliability.

---

## 2. Color System

AKVORIX uses a **Deep Plum-Purple & Near-Black / Clean Light** palette. For video production, dark backgrounds (`#080808` / `#0D0910`) with glowing purple accents (`#6B3F69` → `#A97EA7`) are recommended for high contrast and futuristic appeal, while `#F7F7F7` / `#FFFFFF` are used for clean UI/product showcases.

### Brand & Accent Colors

| Token | Hex / Value | Usage |
|---|---|---|
| **Primary Brand Purple** | `#6B3F69` | Main brand color, primary CTAs, badges, highlights |
| **Primary Hover / Deep Plum** | `#4A2B48` | Gradient ends, hover states, deep shadows |
| **Accent Lavender-Plum** | `#8B5F89` | Secondary highlights, gradient midpoints, icons |
| **Soft Lilac Highlight** | `#A97EA7` | Gradient ends, subtle text accents on dark backgrounds |
| **Primary Glow** | `rgba(107, 63, 105, 0.35)` – `0.55` | Ambient radial glows, button/card drop shadows |
| **Accent Glow** | `rgba(139, 95, 137, 0.40)` | Secondary ambient lighting |

### Neutral & Surface Colors

| Mode | Token | Hex | Usage |
|---|---|---|---|
| **Dark (Video / Hero)** | Dark Canvas | `#080808` | Primary dark video background |
| **Dark (Cards / Modals)** | Deep Obsidian Plum | `#0D0910` / `#141416` | Email cards, dark UI overlays, lower-thirds |
| **Light (Website Default)** | Background | `#F7F7F7` | Clean page background |
| **Light (Surface)** | Surface | `#FFFFFF` | Elevated cards, containers |
| **Light (Card)** | Card | `#F0F0F0` | Subtle nested blocks |
| **Light (Border)** | Border | `#E0E0E0` | Dividers, subtle strokes |
| **Text (Light Mode)** | Primary / Secondary / Muted | `#0A0A0A` / `#404040` / `#737373` | Headings, body copy, captions |

### Semantic / Status Colors

| Meaning | Hex | Usage |
|---|---|---|
| **Success** | `#22c55e` | Positive metrics, live status dots, ROI gains |
| **Warning / Gold Accent** | `#f59e0b` (Gold gradient: `#FFB800` → `#FF8C00`) | Highlights, ratings, key callouts |
| **Error** | `#E8001D` | Alerts, problem-state visuals |
| **Info** | `#3b82f6` | System indicators, links |

### Official Gradients & Glassmorphism

```css
/* Primary Brand Gradient (Text, Borders, Badges, Buttons) */
background: linear-gradient(135deg, #6B3F69 0%, #8B5F89 50%, #A97EA7 100%);

/* Primary Button Gradient */
background: linear-gradient(135deg, #6B3F69 0%, #4A2B48 100%);

/* Ambient Radial Backdrop Glow (for dark video scenes) */
background: radial-gradient(ellipse 70% 55% at 50% 0%, rgba(107, 63, 105, 0.25), transparent);

/* Glass Card Overlay */
background: rgba(255, 255, 255, 0.55); /* Light */
backdrop-filter: blur(20px);
border: 1px solid rgba(107, 63, 105, 0.12);
```

---

## 3. Typography

| Role | Font Family | Weights | Usage in Video & UI |
|---|---|---|---|
| **Display / Headings** | `Syne`, `HelveticaNowDisplay-Medium`, `Helvetica Neue` | 500, 600, 700, 800 | Bold hero titles, kinetic typography, scene headers |
| **Body / UI** | `Inter`, `HelveticaNowDisplayW01-Rg`, `system-ui` | 300, 400, 500, 600, 700 | Subtitles, lower-thirds, feature descriptions |
| **Technical / Metrics** | `JetBrains Mono` | 400, 500 | Code snippets, API/workflow nodes, KPI counters, timestamps |

---

## 4. Logos & Visual Assets

All official brand assets live in `public/` and `src/images/`.

### Logo Files

| Asset | Path | When to Use |
|---|---|---|
| **Purple Orbit Logo (Primary Mark)** | `public/AKVORIX Purple Orbit Logo.png` / `public/images/logo.png` | App icon, intro/outro emblem, watermark, dark or light backgrounds |
| **White Wordmark** | `public/images/AKVORIX_white_text.png` / `src/images/AKVORIX_white_text.png` | **Dark video backgrounds** (`#080808`, `#0D0910`, `#6B3F69`) |
| **Black Wordmark** | `public/images/AKVORIX_black_text.png` / `src/images/AKVORIX_black_text.png` | **Light backgrounds** (`#F7F7F7`, `#FFFFFF`) |
| **Futuristic Black Logotype** | `public/images/AKVORIX Futuristic Black Logotype.png` | High-res title cards on light backgrounds |
| **App / Favicon Mark** | `public/icon.png` (512×512) | Square avatars, social profile icons, end-card badges |

### Character, Hero & Existing Video Assets

| Asset | Path | Description |
|---|---|---|
| **Hero Visual** | `public/hero-image.png` / `src/images/hero-image.png` | Core hero visual |
| **AI Robot Mascot** | `public/robot.png` / `public/images/robot.png` | 3D/AI assistant character visual |
| **Existing Brand Video** | `public/video/brandvideo.mp4` (`brandvideo1.mp4`) | Reference brand video & poster (`public/video/brandvideo-poster.jpg`) |
| **Product Screenshots** | `public/project_images/` | Showcase visuals (Autonomous AI Software Engineer, AI Assistant, Web Apps, etc.) |

### Logo Usage Rules
- **Minimum clear space:** Keep padding around the logo equal to at least the height of the `A` in `AKVORIX`.
- **Contrast:** Always use `AKVORIX_white_text.png` on dark scenes (`#080808` / `#0D0910`) and `AKVORIX_black_text.png` on light scenes (`#F7F7F7` / `#FFFFFF`).
- **Do not** stretch, recolor to off-brand neon hues, or place the dark logotype on dark purple without a glow/container.

---

## 5. Video & Motion Design Direction

To match the AKVORIX website aesthetic (`tailwind.config.ts` & `globals.css`):

- **Atmosphere:** Dark-first (`#080808` canvas) with subtle fractal noise texture (`opacity: 0.03`), soft blurred purple radial orbs (`rgba(107, 63, 105, 0.25–0.50)`), and frosted glass cards (`backdrop-filter: blur(20px)`).
- **Motion Language:**
  - **Smooth ease-out entrances** (`0.6s ease-out` slide-up / fade-in).
  - **Floating 3D/UI elements** (gentle 6s ease-in-out vertical float).
  - **Data flow & connectors:** Glowing `#6B3F69` → `#8B5F89` light pulses traveling along thin node-to-node lines (representing n8n workflows & AI agents).
  - **Text reveals:** Clean kinetic `Syne` headlines with `.gradient-text` (`#6B3F69` → `#8B5F89` → `#A97EA7`) on key emphasis words, paired with `JetBrains Mono` tags/counters.

### Suggested Video Structure (30–60s Brand Promo)
1. **Hook (0–5s):** Dark `#080808` canvas, subtle purple glow pulse, bold `Syne` kinetic text: *"Manual work slows growth."*
2. **Brand Reveal (5–12s):** `AKVORIX Purple Orbit Logo.png` + `AKVORIX_white_text.png` reveal with `#6B3F69` → `#A97EA7` light sweep.
3. **Solution Showcase (12–35s):** Glassmorphic UI cards showing:
   - Custom AI Agents (24/7 customer support & lead qualification)
   - n8n Workflow Automation (connected nodes with `#8B5F89` data pulses)
   - Web & Full-Stack Engineering (high-conversion product UIs from `public/project_images/`)
4. **Impact / Metrics (35–45s):** `JetBrains Mono` counters — *"Save Hours · Cut Costs · Scale Faster"*.
5. **Outro / CTA (45–60s):** Centered `AKVORIX` logo on `#0D0910`, CTA button (`linear-gradient(135deg, #6B3F69, #4A2B48)`): **"Automate Your Business — akvorix.com"**.

---

## 6. Core Services & Industries (For Captions / Lower-Thirds)

- **Core Offerings:** AI Automation · Custom AI Agents · n8n Workflow Development · Website & Web App Development · API Integration · Business Process Automation
- **Key Industries:** Healthcare & Dental · Real Estate · Restaurants & Hospitality · E-Commerce · Construction · Interior Design · Automotive Dealerships

---

## 7. Official Links & Socials

- **Website:** https://akvorix.com
- **Email:** `support@akvorix.com` · `akvorix.support@gmail.com`
- **LinkedIn:** https://www.linkedin.com/company/akvorix
- **Instagram:** https://www.instagram.com/akvorix/
- **Twitter / X:** https://twitter.com/akvorix
- **YouTube:** https://youtube.com/@akvorix
- **GitHub:** https://github.com/AJAjith0503/Akvorix
