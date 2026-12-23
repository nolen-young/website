"use client";

import { useEffect } from "react";

interface ScrollChoreographyProps {
  onActiveChapter?: (chapterId: string) => void;
  chapterIds: string[];
}

export function ScrollChoreography({
  onActiveChapter,
  chapterIds,
}: ScrollChoreographyProps) {
  useEffect(() => {
    const pageRoot = document.querySelector(".birds-page");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const supportsNativeProgress = CSS.supports(
      "(animation-timeline: scroll()) and (animation-range: 0% 100%)"
    );
    const progressEl = document.getElementById("nr-scroll-progress");

    if (!reducedMotion && pageRoot) {
      pageRoot.classList.add("nr-motion-ready");
    }

    // 1. Reveal elements smoothly on scroll (compositor-only opacity + transform)
    const revealEls = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    let revealObserver: IntersectionObserver | null = null;

    if (reducedMotion) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    } else {
      // Immediately reveal anything already in or above the viewport on mount
      const revealInOrAboveViewport = () => {
        const vh = window.innerHeight;
        for (const el of revealEls) {
          if (el.classList.contains("is-visible")) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top < vh * 1.02) {
            el.classList.add("is-visible");
            revealObserver?.unobserve(el);
          }
        }
      };

      revealInOrAboveViewport();

      revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
              entry.target.classList.add("is-visible");
              revealObserver?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0, rootMargin: "0px 0px -12px 0px" }
      );

      revealEls.forEach((el) => {
        if (!el.classList.contains("is-visible")) {
          revealObserver?.observe(el);
        }
      });
    }

    // 2. Deterministic scrollspy for sticky chapter navigation (works cleanly on tall sections)
    const spySections = onActiveChapter
      ? chapterIds
          .map((id) => document.getElementById(id))
          .filter((el): el is HTMLElement => el !== null)
      : [];
    let lastActiveChapter = "";

    // 3. Passive scroll listener for parallax coastlines, scrollspy + fallback tide progress bar
    const parallaxEls = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const vh = window.innerHeight;

      // Ensure fast scroll / anchor jumps never leave sections hidden
      if (!reducedMotion) {
        for (const el of revealEls) {
          if (el.classList.contains("is-visible")) continue;
          if (el.getBoundingClientRect().top < vh * 1.02) {
            el.classList.add("is-visible");
            revealObserver?.unobserve(el);
          }
        }
      }

      if (onActiveChapter && spySections.length > 0) {
        let currentId = spySections[0].id;
        if (scrollY + vh >= document.documentElement.scrollHeight - 24) {
          currentId = spySections[spySections.length - 1].id;
        } else {
          const triggerY = Math.min(220, vh * 0.28);
          for (const sec of spySections) {
            if (sec.getBoundingClientRect().top <= triggerY) {
              currentId = sec.id;
            } else {
              break;
            }
          }
        }
        if (currentId !== lastActiveChapter) {
          lastActiveChapter = currentId;
          onActiveChapter(currentId);
        }
      }

      if (!supportsNativeProgress && progressEl) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
        const pct = Math.min(1, Math.max(0, scrollY / maxScroll));
        progressEl.style.transform = `scaleX(${pct.toFixed(4)})`;
      }

      if (!reducedMotion && parallaxEls.length > 0) {
        const isMobile = window.innerWidth < 640;
        const maxShift = isMobile ? 28 : 48;
        for (const el of parallaxEls) {
          const parent = el.parentElement;
          if (!parent) continue;
          const rect = parent.getBoundingClientRect();
          if (rect.bottom < -120 || rect.top > vh + 120) continue;
          const factor = parseFloat(el.dataset.parallax ?? "0.10");
          const centerOffset = rect.top + rect.height * 0.5 - vh * 0.5;
          const shift = Math.max(-maxShift, Math.min(maxShift, -centerOffset * factor));
          el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
        }
      }
    };

    const scheduleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", scheduleScroll, { passive: true });
    updateOnScroll();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", scheduleScroll);
      revealObserver?.disconnect();
    };
  }, [chapterIds, onActiveChapter]);

  return null;
}
