---
name: Fretarium
description: A tactile, privacy-first guitar theory workbench.
colors:
  paper: "#f3ead7"
  paper-deep: "#e6d6ba"
  ink: "#211c16"
  ink-muted: "#655844"
  wood: "#35271b"
  wood-deep: "#211911"
  amber: "#b85d08"
  amber-bright: "#e6a23f"
  rule: "#aa9777"
  fret: "#81725a"
  focus: "#0b62a1"
  success: "#2d6b43"
  action: "#874000"
  action-foreground: "#fff5e6"
typography:
  display:
    fontFamily: Aptos, Segoe UI Variable, Segoe UI, Arial, sans-serif
    fontSize: clamp(2.4rem, 6vw, 5.8rem)
    fontWeight: 760
    lineHeight: 0.98
    letterSpacing: "-0.055em"
  headline:
    fontFamily: Aptos, Segoe UI Variable, Segoe UI, Arial, sans-serif
    fontSize: clamp(1.38rem, 3vw, 2.15rem)
    fontWeight: 750
    lineHeight: 1.14
  body:
    fontFamily: Aptos, Segoe UI Variable, Segoe UI, Arial, sans-serif
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: Aptos, Segoe UI Variable, Segoe UI, Arial, sans-serif
    fontSize: 0.75rem
    fontWeight: 800
    letterSpacing: "0.04em"
rounded:
  sm: 4px
  md: 7px
  lg: 18px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 48px
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.action-foreground}"
    rounded: "{rounded.md}"
    padding: 10px 16px
  button-primary-hover:
    backgroundColor: "#6d3100"
    textColor: "{colors.action-foreground}"
    rounded: "{rounded.md}"
    padding: 10px 16px
---

# Design System: Fretarium

## Overview

**Creative North Star: "The Fretboard Workbench"**

Fretarium should feel like a well-used music stand, paper notebook, and
walnut fretboard laid beside the instrument. It is an Operate-mode product:
clear controls and familiar interaction patterns always lead; the physical
language gives those controls a memorable, task-ready frame.

The system is tactile rather than decorative, compact rather than dashboardy,
and warm without becoming nostalgic. Paper lines, fret-wire rules, amber
markers, and offset depth make the interface feel handled while preserving
WCAG contrast and quiet dark-mode ergonomics.

**Key Characteristics:**

- A single dependable system sans family with a tight, strong hierarchy
- Restrained amber action color and semantic state colors
- Walnut, paper, brass, and fret-wire references
- Bordered tool surfaces with offset shadows
- Mobile controls that reflow or move to a fixed 68px task rail

## Colors

The palette uses warm paper and ink as the neutral field, walnut for instrument
material, and amber for action and current selection.

### Primary

- **Workbench amber** is used for current state, primary action, and fretboard
  markers. Its deep action variant is reserved for text on light paper.
- **Brass highlight** lifts root markers and selected instrument details.

### Neutral

- **Workshop paper** carries page and fretboard surfaces.
- **Graphite ink** carries body and heading text.
- **Walnut and walnut-deep** create fretboard and install-icon material.
- **Aged rule and fret metal** separate controls and draw physical fret lines.

### Named Rules

**The Privacy Over Palette Rule.** State and task clarity outrank decorative
color. Persistence, correctness, root, and selection states always add text,
shape, or a label.

**The Dark-Material Rule.** Dark mode is not a reversed paper page. Amber becomes
brighter, paper becomes charcoal-walnut, and wood remains a readable tonal
surface.

## Typography

The system uses a local system sans stack. No remote font request is permitted.
The same family changes weight, width, and tracking to establish hierarchy.

### Hierarchy

- **Display:** 760 weight, clamped to 5.8rem maximum, 0.98 line height.
- **Headline:** 750 weight, clamped from 1.38rem to 2.15rem.
- **Body:** regular weight, 1.65 line height, with prose kept to a readable
  65-75ch measure where space allows.
- **Label:** 800 weight, compact 0.68-0.78rem size, controlled tracking.

### Named Rules

**The Familiar Control Rule.** Labels, buttons, form controls, values, and data
use the same workhorse family. Expressive material belongs in the fretboard
and composition, not in control lettering.

## Layout

Wide product pages use a constrained 1180px workbench grid with a persistent
top navigation. Feature pages combine one task/editor column with a wider
diagram or result area. Lists, controls, and diagrams remain one column on
phones.

At 760px, top navigation becomes a fixed 68px task rail, the content receives
matching bottom clearance, and section summaries stack. Fretboards scroll only
inside a labeled region. No supported viewport may cause page-level horizontal
overflow at 320 CSS pixels or 200% zoom.

Spacing uses a compact 8/12/16/24/48 rhythm, with larger separation between
tasks than within a field group.

## Elevation & Depth

The system is flat by default and gains offset depth only where physical
material is the subject: the fretboard, install icon, persistence notice, and
PWA update notice. Shadows travel down and right with soft blur. They never
form zero-offset colored halos.

The paper background uses faint horizontal rules; the fretboard uses tonal
wood grain and fret-wire lines. These textures stay subtle and are not needed
to understand state.

## Shapes

Controls use 4-7px corners. Major workbench surfaces use 7px corners. Only the
fretboard neck and install mark earn 18px or circular geometry. Borders are
thin and structural. Do not use colored 3px side rails or generic floating
card shells as the page structure.

Root fretboard notes use a double-style border and label. Selected, correct,
incorrect, muted, and barre states add shape, pattern, or text in addition to
color.

## Components

### Buttons

- **Primary:** deep amber action background, light foreground, 44px minimum
  height, 5-7px radius, 10px 16px padding.
- **Hover:** deepen toward walnut; never move the button enough to affect
  pointer targeting.
- **Secondary:** paper or transparent surface, 1px rule, strong readable ink.
- **Danger:** explicit red text/border plus confirmation copy, never color only.

### Inputs

Fields use paper background, a 1px rule, 5px radius, and a 46px minimum height.
Focus uses a 3px high-contrast offset ring. Errors include path-specific or
field-local text and retain valid prior state.

### Navigation

Desktop uses a compact top rail with a text label and active underline. Mobile
uses six fixed bottom destinations at 44px or larger, with glyph plus label and
the same active marker. Do not duplicate mobile and desktop links in the focus
order.

### Fretboard

The shared SVG has physical low-to-high data, an accessible title/description,
a structured note-list equivalent, visible fret numbers, and a scroll region
when needed. String order mirrors visually for left-handed mode without
changing the physical data.

### Notices

Persistence and PWA notices remain visible until resolved or explicitly
dismissed. They explain the failure and preserve a useful online/session
fallback without claiming false success.

## Do's and Don'ts

### Do:

- **Do** keep one factual control vocabulary across chords, scales, trainer,
  keys, and settings.
- **Do** use original local assets and system type only.
- **Do** show root, state, correctness, and failure with text or shape.
- **Do** preserve a visible focus indicator in light and dark themes.
- **Do** label practical voicings separately from a complete theoretical pitch
  inventory when chord tones are omitted.

### Don't:

- **Don't** turn every task into the same-size card grid.
- **Don't** add remote fonts, imagery, analytics, or runtime API calls.
- **Don't** use a fretboard-only color distinction for an important state.
- **Don't** make a static chart interactive unless it owns a real task.
