# VaxInfo motion guide

This frontend uses `framer-motion` for interruptible component transitions and `gsap` for staged page entrance and scroll reveal. The visual rhythm follows the mobile tokens: 120ms press feedback, 180ms icon changes, 210ms card transitions, 300ms screen changes, and a 720ms entrance.

## Rules

- Animate opacity and transform instead of layout dimensions.
- Use slow in and slow out easing for entrances and exits.
- Use stagger for related content, with a short delay between items.
- Keep the primary action visually and spatially clear.
- Do not block input while an animation is running.
- Respect `prefers-reduced-motion` in both CSS and JavaScript.
- Keep decorative motion subtle and give every meaningful transition a clear cause.
- Use scale, press feedback, and follow through only on interactive surfaces.
- Preserve spatial continuity between public pages and workspace pages.

## Shared primitives

- `components/motion/Reveal.js` provides viewport driven entrance and stagger helpers.
- `components/motion/GsapReveal.js` provides scroll triggered reveals.
- `components/motion/HeroMotion.js` controls the landing entrance and ambient hero motion.
