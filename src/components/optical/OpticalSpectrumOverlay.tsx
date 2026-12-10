'use client';

import React, { useEffect, useMemo } from 'react';
import { OpticalThemeState, LUMBROS_SPECTRUM_BANDS } from './types';

interface OpticalSpectrumOverlayProps {
  state: OpticalThemeState;
}

export function OpticalSpectrumOverlay({ state }: OpticalSpectrumOverlayProps) {
  // Sync state with HTML document styles and CSS custom properties
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;

    // 1. Prescription-based font scale:
    // Positive diopters (+0.25 to +6.00) provide reading glasses magnification (1.00x to 1.25x)
    const fontScale =
      state.prescriptionStrength > 0
        ? 1 + Math.min(0.25, (state.prescriptionStrength / 6.0) * 0.25)
        : 1;

    // 2. Acuity contrast curve:
    // Higher prescriptions increase edge contrast to reduce eye fatigue
    const absDiopter = Math.abs(state.prescriptionStrength);
    const contrastBoost = 1 + absDiopter * 0.02 + (state.acuitySharpness ? 0.04 : 0);

    // 3. Transparency & Blur properties
    const glassOpacity = Math.max(0.1, 1 - (state.transparency / 100) * 0.45);
    const backdropBlurPx = `${state.backdropBlur}px`;

    // Apply CSS variables to root
    root.style.setProperty('--crm-font-scale', fontScale.toFixed(3));
    root.style.setProperty('--crm-optical-contrast', contrastBoost.toFixed(3));
    root.style.setProperty('--crm-glass-opacity', glassOpacity.toFixed(3));
    root.style.setProperty('--crm-glass-blur', backdropBlurPx);

    // Data attributes for theme overrides and accessibility
    root.setAttribute('data-theme-override', state.themeMode);
    root.setAttribute('data-color-assist', state.colorVisionAssist);
    root.setAttribute('data-optical-active', 'true');

    // Subtle edge acuity tuning on body
    // setProperty('-webkit-font-smoothing') rather than style.webkitFontSmoothing:
    // the latter is a webkit vendor extension absent from CSSStyleDeclaration's
    // types, and setProperty is the standards way to set a vendor-prefixed
    // custom property (adapted from the FOOM branch for current tsc).
    if (state.acuitySharpness) {
      document.body.style.textRendering = 'optimizeLegibility';
      document.body.style.setProperty('-webkit-font-smoothing', 'antialiased');
    } else {
      document.body.style.textRendering = '';
      document.body.style.removeProperty('-webkit-font-smoothing');
    }

    return () => {
      // Clean up on unmount
      root.removeAttribute('data-theme-override');
      root.removeAttribute('data-color-assist');
      root.style.removeProperty('--crm-font-scale');
      root.style.removeProperty('--crm-optical-contrast');
      root.style.removeProperty('--crm-glass-opacity');
      root.style.removeProperty('--crm-glass-blur');
    };
  }, [
    state.prescriptionStrength,
    state.acuitySharpness,
    state.transparency,
    state.backdropBlur,
    state.themeMode,
    state.colorVisionAssist,
  ]);

  // Compute optical tint overlay style based on spectrum wavelength and intensity
  const spectrumOverlayStyle = useMemo(() => {
    if (state.spectrumWavelength === 0 || state.spectrumIntensity === 0) {
      return null;
    }

    const intensity = Math.min(100, Math.max(0, state.spectrumIntensity)) / 100;

    // Dynamic prism mode: multi-stop rotating chromatic dispersion
    if (state.spectrumWavelength === -1) {
      return {
        background: `linear-gradient(135deg, rgba(255,0,128,${(intensity * 0.08).toFixed(3)}), rgba(0,255,200,${(intensity * 0.08).toFixed(3)}), rgba(255,220,0,${(intensity * 0.08).toFixed(3)}))`,
        mixBlendMode: 'color' as const,
      };
    }

    const band = LUMBROS_SPECTRUM_BANDS.find((b) => b.wavelength === state.spectrumWavelength);
    if (!band || !band.filterStyle) {
      return null;
    }

    // Scale alpha by user intensity slider
    const hex = band.colorHex;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const alpha = (intensity * 0.14).toFixed(3);

    return {
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${alpha})`,
      mixBlendMode: band.filterStyle.blendMode as any,
    };
  }, [state.spectrumWavelength, state.spectrumIntensity]);

  // Color Vision Deficiency Filter Matrix for accessibility
  const svgFilterId = useMemo(() => {
    if (state.colorVisionAssist === 'none') return null;
    return `crm-cvd-${state.colorVisionAssist}`;
  }, [state.colorVisionAssist]);

  return (
    <>
      {/* Hidden SVG Filter Definitions for Color Accessibility (Deuteranopia, Protanopia, Tritanopia) */}
      <svg className="hidden" aria-hidden="true">
        <defs>
          {/* Deuteranopia (Green-Weakness) Compensating Contrast Matrix */}
          <filter id="crm-cvd-deuteranopia">
            <feColorMatrix
              type="matrix"
              values="0.625 0.375 0 0 0
                      0.700 0.300 0 0 0
                      0 0.300 0.700 0 0
                      0 0 0 1 0"
            />
          </filter>
          {/* Protanopia (Red-Weakness) Luminance Balancing Matrix */}
          <filter id="crm-cvd-protanopia">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0
                      0.558 0.442 0 0 0
                      0 0.242 0.758 0 0
                      0 0 0 1 0"
            />
          </filter>
          {/* Tritanopia (Blue-Weakness) Matrix */}
          <filter id="crm-cvd-tritanopia">
            <feColorMatrix
              type="matrix"
              values="0.950 0.050 0 0 0
                      0 0.433 0.567 0 0
                      0 0.475 0.525 0 0
                      0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Non-blocking Ambient Optical Spectrum Tint Overlay */}
      {spectrumOverlayStyle && (
        <div
          id="crm-optical-spectrum-lens"
          className="pointer-events-none fixed inset-0 z-[9990] transition-colors duration-500"
          style={spectrumOverlayStyle}
          aria-hidden="true"
        />
      )}

      {/* Color Vision Assist Accessibility Layer (if active) */}
      {svgFilterId && (
        <div
          id="crm-optical-cvd-filter"
          className="pointer-events-none fixed inset-0 z-[9989]"
          style={{
            backdropFilter: `url(#${svgFilterId})`,
            WebkitBackdropFilter: `url(#${svgFilterId})`,
          }}
          aria-hidden="true"
        />
      )}

      {/* Monochrome mode filter */}
      {state.colorVisionAssist === 'monochrome' && (
        <div
          id="crm-optical-mono-filter"
          className="pointer-events-none fixed inset-0 z-[9989]"
          style={{
            backdropFilter: 'grayscale(100%) contrast(110%)',
            WebkitBackdropFilter: 'grayscale(100%) contrast(110%)',
          }}
          aria-hidden="true"
        />
      )}
    </>
  );
}
