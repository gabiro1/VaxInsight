"use client";

import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ChevronDown } from "lucide-react";

gsap.registerPlugin(ScrollToPlugin);

export function ScrollCue({ targetId }) {
  function handleClick(event) {
    event.preventDefault();
    const target = document.getElementById(targetId);
    if (!target) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      target.scrollIntoView();
      return;
    }

    gsap.to(window, {
      duration: 1.35,
      ease: "power2.inOut",
      scrollTo: { y: target, offsetY: 0 },
    });
  }

  return (
    <a className="scrollCue" href={`#${targetId}`} aria-label="Scroll to discover more" onClick={handleClick}>
      <span aria-hidden="true" />
      <ChevronDown size={16} aria-hidden="true" />
    </a>
  );
}
