"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

export interface CampusSlide {
  src: string;
  fallbackSrc: string;
  alt: string;
}

interface HeroSlideshowProps {
  slides: CampusSlide[];
  headline: string;
  subheadline: string;
  badgePrimary: string;
  badgeSecondary: string;
  badgeTertiary: string;
}

export default function HeroSlideshow({
  slides,
  headline,
  subheadline,
  badgePrimary,
  badgeSecondary,
  badgeTertiary,
}: HeroSlideshowProps) {
  const safeSlides = slides.length > 0 ? slides : [
    {
      src: "/reva_campus_main.jpg",
      fallbackSrc: "/reva_campus_main.jpg",
      alt: "REVA University Rukmini Knowledge Park Campus",
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const totalSlides = safeSlides.length;

  const goToNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  const goToPrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  useEffect(() => {
    if (isPaused || totalSlides <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused, totalSlides, activeIndex]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(deltaX) > 45 && totalSlides > 1) {
      if (deltaX < 0) {
        goToNext();
      } else {
        goToPrev();
      }
    }
  };

  return (
    <section
      aria-label="REVA University Campus Slideshow"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        position: "relative",
        width: "100%",
        marginTop: "-1.25rem",
        minHeight: "clamp(470px, 64vh, 620px)",
        display: "flex",
        alignItems: "center",
        overflow: "hidden",
        backgroundColor: "#0f172a",
        borderBottom: "4px solid #e85d04",
      }}
    >
      {/* Crossfading Campus Background Slides */}
      {safeSlides.map((slide, idx) => {
        const isActive = idx === activeIndex;
        const resolvedSrc = failedSlides[idx] ? slide.fallbackSrc : slide.src;
        return (
          <div
            key={`${slide.src}-${idx}`}
            aria-hidden={!isActive}
            style={{
              position: "absolute",
              inset: 0,
              opacity: isActive ? 1 : 0,
              transform: isActive ? "scale(1)" : "scale(1.03)",
              transition: "opacity 800ms ease-in-out, transform 1600ms ease-out",
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            <Image
              src={resolvedSrc}
              alt={slide.alt}
              fill
              priority={idx === 0}
              sizes="100vw"
              onError={() => {
                setFailedSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
              }}
              style={{
                objectFit: "cover",
                objectPosition: "center",
              }}
            />
          </div>
        );
      })}

      {/* Dark Readability Gradient Overlay */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(100deg, rgba(15, 23, 42, 0.90) 0%, rgba(15, 23, 42, 0.72) 52%, rgba(15, 23, 42, 0.42) 100%)",
          zIndex: 1,
          pointerEvents: "none",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(to top, rgba(15, 23, 42, 0.6) 0%, transparent 38%)",
          zIndex: 1,
          pointerEvents: "none",
        }}
      />

      {/* Foreground Content */}
      <div
        className="container"
        style={{
          padding: "64px 24px 76px 24px",
          position: "relative",
          zIndex: 2,
          width: "100%",
        }}
      >
        <div style={{ maxWidth: "760px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "18px" }}>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: "4px",
                background: "#e85d04",
                color: "#ffffff",
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {badgePrimary}
            </span>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: "4px",
                background: "rgba(217, 119, 6, 0.25)",
                border: "1px solid rgba(245, 158, 11, 0.55)",
                color: "#fcd34d",
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              {badgeSecondary}
            </span>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: "4px",
                background: "rgba(255, 255, 255, 0.14)",
                border: "1px solid rgba(255, 255, 255, 0.28)",
                color: "#f8fafc",
                fontSize: "0.75rem",
                fontWeight: 600,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              {badgeTertiary}
            </span>
          </div>

          <div
            style={{
              fontSize: "0.95rem",
              fontWeight: 700,
              color: "#fb923c",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "8px",
            }}
          >
            REVA AlumniSphere
          </div>

          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2rem, 4.4vw, 3.35rem)",
              fontWeight: 700,
              lineHeight: 1.12,
              color: "#ffffff",
              marginBottom: "16px",
              letterSpacing: "-0.02em",
              textShadow: "0 2px 12px rgba(0, 0, 0, 0.35)",
            }}
          >
            {headline}
          </h1>

          <p
            style={{
              fontSize: "clamp(0.95rem, 1.4vw, 1.06rem)",
              lineHeight: 1.65,
              color: "#f1f5f9",
              marginBottom: "28px",
              maxWidth: "660px",
              textShadow: "0 1px 8px rgba(0, 0, 0, 0.3)",
            }}
          >
            {subheadline}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
            <Link href="/alumni" className="btn btn-accent" style={{ padding: "12px 24px", fontSize: "0.95rem" }}>
              Explore Alumni Directory
            </Link>
            <Link
              href="/analytics"
              className="btn"
              style={{
                padding: "12px 22px",
                fontSize: "0.95rem",
                background: "rgba(15, 23, 42, 0.55)",
                color: "#ffffff",
                border: "1px solid rgba(255, 255, 255, 0.45)",
                fontWeight: 600,
              }}
            >
              Placement Analytics
            </Link>
          </div>
        </div>
      </div>

      {/* Previous & Next Navigation Arrows */}
      {totalSlides > 1 && (
        <>
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous slide"
            className="hero-slide-arrow hero-slide-prev"
            style={{
              position: "absolute",
              left: "16px",
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 3,
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              border: "1px solid rgba(255, 255, 255, 0.32)",
              background: "rgba(15, 23, 42, 0.55)",
              color: "#ffffff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              backdropFilter: "blur(4px)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={goToNext}
            aria-label="Next slide"
            className="hero-slide-arrow hero-slide-next"
            style={{
              position: "absolute",
              right: "16px",
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 3,
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              border: "1px solid rgba(255, 255, 255, 0.32)",
              background: "rgba(15, 23, 42, 0.55)",
              color: "#ffffff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              backdropFilter: "blur(4px)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </>
      )}

      {/* Bottom Indicator Dots */}
      {totalSlides > 1 && (
        <div
          role="tablist"
          aria-label="Campus slide selector"
          style={{
            position: "absolute",
            bottom: "18px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 3,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 12px",
            borderRadius: "9999px",
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
          }}
        >
          {safeSlides.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={`dot-${idx}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`View slide ${idx + 1}: ${slide.alt}`}
                onClick={() => setActiveIndex(idx)}
                style={{
                  width: active ? "26px" : "9px",
                  height: "9px",
                  borderRadius: "9999px",
                  border: "none",
                  background: active ? "#e85d04" : "rgba(255, 255, 255, 0.55)",
                  cursor: "pointer",
                  transition: "all 0.28s ease",
                  padding: 0,
                }}
              />
            );
          })}
        </div>
      )}

      <style>{`
        .hero-slide-arrow:hover {
          background: rgba(232, 93, 4, 0.9) !important;
          border-color: #e85d04 !important;
        }
        @media (max-width: 768px) {
          .hero-slide-arrow {
            width: 34px !important;
            height: 34px !important;
            top: auto !important;
            bottom: 16px !important;
            transform: none !important;
          }
          .hero-slide-prev {
            left: 14px !important;
          }
          .hero-slide-next {
            right: 14px !important;
          }
        }
      `}</style>
    </section>
  );
}
