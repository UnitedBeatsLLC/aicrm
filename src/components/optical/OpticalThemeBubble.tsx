'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTheme } from 'next-themes';
import {
  Sun,
  Moon,
  Monitor,
  Eye,
  Glasses,
  Sliders,
  RotateCcw,
  Sparkles,
  X,
  Check,
  Layers,
  Move,
  Activity,
  Zap,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  OpticalThemeState,
  DEFAULT_OPTICAL_STATE,
  LUMBROS_SPECTRUM_BANDS,
  OPTICAL_PRESETS,
  OpticalThemeMode,
  OpticalTab,
  OpticalDockPosition,
  ColorVisionAssist,
} from './types';
import { opticalSound } from './optical-sound';
import { OpticalSpectrumOverlay } from './OpticalSpectrumOverlay';

const STORAGE_KEY = 'crm_optical_theme_state_v1';

export function OpticalThemeBubble() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();
  const [state, setState] = useState<OpticalThemeState>(DEFAULT_OPTICAL_STATE);
  const [showSnellenChart, setShowSnellenChart] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load persisted state from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setState((prev) => ({
          ...prev,
          ...parsed,
          // Respect initial system/theme if previously synced
          themeMode: parsed.themeMode || (theme as OpticalThemeMode) || 'system',
        }));
      } else if (theme) {
        setState((prev) => ({
          ...prev,
          themeMode: (theme as OpticalThemeMode) || 'system',
        }));
      }
    } catch {
      // Storage unavailable or blocked
    }
    setMounted(true);
    // Mount-only hydrate: re-running on theme flips would overwrite persisted state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist state updates to localStorage
  const updateState = useCallback((updates: Partial<OpticalThemeState>) => {
    setState((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Silently handle quota errors
      }
      return next;
    });
  }, []);

  // Synchronize theme changes with next-themes
  const handleThemeModeChange = (mode: OpticalThemeMode) => {
    opticalSound.playClick(state.soundEnabled);
    updateState({ themeMode: mode });

    if (mode === 'light' || mode === 'solar') {
      setTheme('light');
    } else if (mode === 'dark' || mode === 'oled' || mode === 'cyber') {
      setTheme('dark');
    } else {
      setTheme('system');
    }
  };

  // Keyboard shortcut listener: Alt + O to toggle HUD, Esc to collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        setState((prev) => {
          const nextCollapsed = !prev.isCollapsed;
          opticalSound.playToggle(!nextCollapsed, prev.soundEnabled);
          updateState({ isCollapsed: nextCollapsed });
          return { ...prev, isCollapsed: nextCollapsed };
        });
      } else if (e.key === 'Escape' && !state.isCollapsed) {
        opticalSound.playToggle(false, state.soundEnabled);
        updateState({ isCollapsed: true });
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const handleCustomToggle = () => {
      setState((prev) => {
        const nextCollapsed = !prev.isCollapsed;
        opticalSound.playToggle(!nextCollapsed, prev.soundEnabled);
        updateState({ isCollapsed: nextCollapsed });
        return { ...prev, isCollapsed: nextCollapsed };
      });
    };
    window.addEventListener('crm-toggle-optical-hud', handleCustomToggle);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('crm-toggle-optical-hud', handleCustomToggle);
    };
  }, [state.isCollapsed, state.soundEnabled, updateState]);

  // If not yet mounted on client, render nothing to avoid SSR mismatch
  if (!mounted) {
    return null;
  }

  // Active spectrum band object
  const activeBand = LUMBROS_SPECTRUM_BANDS.find((b) => b.wavelength === state.spectrumWavelength) || LUMBROS_SPECTRUM_BANDS[0];

  // Formatting helper for diopters: e.g. "+1.50 D", "-2.25 D", "0.00 D Plano"
  const formatDiopter = (val: number) => {
    if (val === 0) return '0.00 D (Plano)';
    const sign = val > 0 ? '+' : '';
    return `${sign}${val.toFixed(2)} D`;
  };

  // Human diagnosis description based on diopter strength
  const getPrescriptionDiagnosis = (val: number) => {
    if (val === 0) return 'Standard 20/20 vision acuity. No optical correction active.';
    if (val > 0) {
      const mag = Math.round((val / 6.0) * 25);
      return `Hyperopia / Reading Glasses: +${val.toFixed(2)} D (+${mag}% magnification, expanded letter spacing).`;
    }
    return `Myopia / Distance Tuning: ${val.toFixed(2)} D (Subpixel edge crispening, anti-blur compensation).`;
  };

  // Corner positioning CSS classes
  const getPositionClasses = (pos: OpticalDockPosition) => {
    switch (pos) {
      case 'bottom-right':
        return 'bottom-6 right-6';
      case 'top-left':
        return 'top-6 left-6';
      case 'top-right':
        return 'top-6 right-6';
      case 'bottom-left':
      default:
        return 'bottom-6 left-6';
    }
  };

  // Cycle dock position
  const cycleDockPosition = () => {
    const positions: OpticalDockPosition[] = ['bottom-left', 'bottom-right', 'top-right', 'top-left'];
    const idx = positions.indexOf(state.dockPosition);
    const nextPos = positions[(idx + 1) % positions.length];
    opticalSound.playClick(state.soundEnabled);
    updateState({ dockPosition: nextPos });
  };

  // Reset to Plano default
  const handleResetToPlano = () => {
    opticalSound.playClick(state.soundEnabled);
    updateState({
      ...DEFAULT_OPTICAL_STATE,
      isCollapsed: false,
      soundEnabled: state.soundEnabled,
      dockPosition: state.dockPosition,
    });
    setTheme('system');
  };

  return (
    <>
      {/* Ambient optical tint overlay layer */}
      <OpticalSpectrumOverlay state={state} />

      <aside
        ref={containerRef}
        aria-label="Lumbros Optical HUD & Theme Engine"
        className={`fixed z-[9999] transition-all duration-300 ease-out font-sans ${getPositionClasses(state.dockPosition)}`}
      >
        {/* COLLAPSED FLOATING BUBBLE */}
        {state.isCollapsed ? (
          <div className="relative group">
            {/* Luminous Pulsing Glow Ring */}
            <div
              className="absolute -inset-1 rounded-full opacity-75 blur-md group-hover:opacity-100 transition-opacity duration-500 animate-pulse"
              style={{
                backgroundColor: activeBand.glowColor,
              }}
            />

            {/* Floating Orb Button */}
            <button
              type="button"
              onClick={() => {
                opticalSound.playToggle(true, state.soundEnabled);
                updateState({ isCollapsed: false });
              }}
              title="Lumbros Optical Spectrum & Theme HUD (Alt + O) • Click to open"
              className="relative w-14 h-14 rounded-full flex items-center justify-center shadow-2xl border-2 transition-transform duration-300 transform group-hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-xl bg-slate-900/85 text-white"
              style={{
                borderColor: activeBand.colorHex,
                boxShadow: `0 0 20px ${activeBand.glowColor}, inset 0 0 12px rgba(255,255,255,0.25)`,
              }}
            >
              {/* Glass Lens Sheen Highlight */}
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/20 to-white/40 pointer-events-none opacity-80" />

              {/* Center Icon */}
              <div className="relative z-10 flex flex-col items-center justify-center">
                {state.prescriptionStrength !== 0 ? (
                  <Glasses className="w-5 h-5 text-emerald-400 drop-shadow" />
                ) : state.themeMode === 'dark' || state.themeMode === 'oled' || state.themeMode === 'cyber' ? (
                  <Moon className="w-5 h-5 text-amber-300 drop-shadow" />
                ) : state.themeMode === 'light' || state.themeMode === 'solar' ? (
                  <Sun className="w-5 h-5 text-amber-400 drop-shadow" />
                ) : (
                  <Eye className="w-5 h-5 text-emerald-300 drop-shadow" />
                )}
              </div>

              {/* Tiny Status Badge Pill */}
              <div
                className="absolute -bottom-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter border shadow-sm"
                style={{
                  backgroundColor: activeBand.colorHex,
                  color: '#000000',
                  borderColor: 'rgba(255,255,255,0.6)',
                }}
              >
                {state.prescriptionStrength !== 0
                  ? `${state.prescriptionStrength > 0 ? '+' : ''}${state.prescriptionStrength.toFixed(1)}D`
                  : state.spectrumWavelength > 0
                  ? `${state.spectrumWavelength}nm`
                  : 'HUD'}
              </div>
            </button>

            {/* Hover Tooltip Card */}
            <div className="absolute left-16 bottom-0 hidden group-hover:flex flex-col bg-slate-950/95 text-slate-100 text-xs px-3 py-2 rounded-xl border border-slate-700 shadow-2xl whitespace-nowrap pointer-events-none backdrop-blur-md z-20">
              <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lumbros Optical HUD & Theme</span>
              </div>
              <div className="text-[10px] text-slate-400">
                λ: {state.spectrumWavelength > 0 ? `${state.spectrumWavelength} nm` : 'Plano'} • PWR: {formatDiopter(state.prescriptionStrength)}
              </div>
              <div className="text-[9px] text-slate-500 mt-0.5">Click to expand or press Alt+O</div>
            </div>
          </div>
        ) : (
          /* EXPANDED INTERACTIVE HUD PANEL */
          <div
            className="w-[360px] sm:w-[420px] max-h-[85vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden backdrop-blur-2xl transition-all duration-300 animate-in fade-in zoom-in-95 bg-slate-950/90 text-slate-100 border-slate-700/80"
            style={{
              boxShadow: `0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 30px ${activeBand.glowColor}`,
            }}
          >
            {/* Header: Title, Telemetry & Controls */}
            <header className="px-4 py-3 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shadow-inner"
                  style={{
                    backgroundColor: activeBand.colorHex,
                    color: '#000',
                  }}
                >
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs tracking-wide text-white">LUMBROS.ME</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      532nm Photopic Center
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    λ: {state.spectrumWavelength > 0 ? `${state.spectrumWavelength}nm` : 'Plano'} | PWR: {formatDiopter(state.prescriptionStrength)}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1">
                {/* Sound Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !state.soundEnabled;
                    opticalSound.playClick(true);
                    updateState({ soundEnabled: next });
                  }}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    state.soundEnabled
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-slate-800/60 border-slate-700 text-slate-500'
                  }`}
                  title={state.soundEnabled ? 'Acoustic feedback enabled' : 'Muted'}
                >
                  {state.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>

                {/* Move / Dock Position */}
                <button
                  type="button"
                  onClick={cycleDockPosition}
                  className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 hover:text-white transition-colors"
                  title={`Docked at ${state.dockPosition}. Click to cycle corners.`}
                >
                  <Move className="w-3.5 h-3.5" />
                </button>

                {/* Reset to Plano */}
                <button
                  type="button"
                  onClick={handleResetToPlano}
                  className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 hover:text-white transition-colors"
                  title="Reset to 20/20 Plano baseline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                {/* Collapse / Close */}
                <button
                  type="button"
                  onClick={() => {
                    opticalSound.playToggle(false, state.soundEnabled);
                    updateState({ isCollapsed: true });
                  }}
                  className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 hover:text-rose-400 transition-colors"
                  title="Collapse floating bubble (Alt + O or Esc)"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Navigation Tabs */}
            <nav className="flex border-b border-slate-800/80 bg-slate-900/30 px-2 pt-2 gap-1 overflow-x-auto text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  updateState({ activeTab: 'quick' });
                }}
                className={`px-3 py-1.5 rounded-t-xl transition-colors flex items-center gap-1.5 ${
                  state.activeTab === 'quick'
                    ? 'bg-slate-800/90 text-emerald-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Presets</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  updateState({ activeTab: 'theme' });
                }}
                className={`px-3 py-1.5 rounded-t-xl transition-colors flex items-center gap-1.5 ${
                  state.activeTab === 'theme'
                    ? 'bg-slate-800/90 text-emerald-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Light/Dark</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  updateState({ activeTab: 'prescription' });
                }}
                className={`px-3 py-1.5 rounded-t-xl transition-colors flex items-center gap-1.5 ${
                  state.activeTab === 'prescription'
                    ? 'bg-slate-800/90 text-emerald-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Glasses className="w-3 h-3" />
                <span>Prescription</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  updateState({ activeTab: 'spectrum' });
                }}
                className={`px-3 py-1.5 rounded-t-xl transition-colors flex items-center gap-1.5 ${
                  state.activeTab === 'spectrum'
                    ? 'bg-slate-800/90 text-emerald-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>12-Spectrum</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  updateState({ activeTab: 'glass' });
                }}
                className={`px-3 py-1.5 rounded-t-xl transition-colors flex items-center gap-1.5 ${
                  state.activeTab === 'glass'
                    ? 'bg-slate-800/90 text-emerald-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>Glass</span>
              </button>
            </nav>

            {/* Tab Contents Scroll Area */}
            <div className="p-4 overflow-y-auto space-y-4 max-h-[55vh] text-xs">
              {/* TAB 1: QUICK PRESETS */}
              {state.activeTab === 'quick' && (
                <div className="space-y-3">
                  <div className="text-[11px] text-slate-400">
                    Engineered optical archetypes inspired by the Lumbros.me visual vault:
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OPTICAL_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          opticalSound.playSpectrumChime(preset.settings.spectrumWavelength || 532, state.soundEnabled);
                          updateState({
                            ...preset.settings,
                          });
                          if (preset.settings.themeMode) {
                            if (preset.settings.themeMode === 'light' || preset.settings.themeMode === 'solar') {
                              setTheme('light');
                            } else if (preset.settings.themeMode === 'dark' || preset.settings.themeMode === 'oled' || preset.settings.themeMode === 'cyber') {
                              setTheme('dark');
                            } else {
                              setTheme('system');
                            }
                          }
                        }}
                        className="text-left p-2.5 rounded-2xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 hover:border-emerald-500/40 transition-all flex flex-col justify-between group cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-base">{preset.icon}</span>
                          <span className="text-[10px] font-bold text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                            Apply →
                          </span>
                        </div>
                        <div className="font-bold text-white text-[11px]">{preset.name}</div>
                        <div className="text-[10px] text-slate-400 mt-1 leading-relaxed line-clamp-2">
                          {preset.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: THEME & LIGHT / DARK CONTROLS */}
              {state.activeTab === 'theme' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      Primary Theme Modes
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('light')}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                          state.themeMode === 'light'
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-lg'
                            : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Sun className="w-5 h-5" />
                        <span>Light</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('dark')}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                          state.themeMode === 'dark'
                            ? 'bg-blue-500/20 border-blue-500 text-blue-300 font-bold shadow-lg'
                            : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Moon className="w-5 h-5" />
                        <span>Dark</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('system')}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                          state.themeMode === 'system'
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold shadow-lg'
                            : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Monitor className="w-5 h-5" />
                        <span>System</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      Specialized Contrast Engines
                    </label>
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('oled')}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                          state.themeMode === 'oled'
                            ? 'bg-slate-900 border-emerald-400 text-white'
                            : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-[11px] flex items-center gap-1.5">
                            <span>🕶️ OLED Pure Obsidian (#000000)</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Deepest black level for zero light bleed and maximum OLED contrast.
                          </div>
                        </div>
                        {state.themeMode === 'oled' && <Check className="w-4 h-4 text-emerald-400" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('solar')}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                          state.themeMode === 'solar'
                            ? 'bg-amber-950/30 border-amber-400 text-amber-200'
                            : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-[11px] flex items-center gap-1.5">
                            <span>☀️ Solar High-Definition White</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Paper-crisp luminance designed for bright daylight and outdoor fieldwork.
                          </div>
                        </div>
                        {state.themeMode === 'solar' && <Check className="w-4 h-4 text-amber-400" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleThemeModeChange('cyber')}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                          state.themeMode === 'cyber'
                            ? 'bg-emerald-950/40 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-[11px] flex items-center gap-1.5">
                            <span>🌿 Lumbros Cyber 532nm Vault</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Signature dark ecosystem with emerald 532nm borders and gold accents.
                          </div>
                        </div>
                        {state.themeMode === 'cyber' && <Check className="w-4 h-4 text-emerald-400" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PRESCRIPTION STRENGTH ENGINE */}
              {state.activeTab === 'prescription' && (
                <div className="space-y-4">
                  {/* Current Diopter Readout */}
                  <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Prescription Strength</div>
                      <div className="text-xl font-extrabold text-emerald-400 font-mono tracking-wide">
                        {formatDiopter(state.prescriptionStrength)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = Math.max(-8.0, Number((state.prescriptionStrength - 0.25).toFixed(2)));
                          opticalSound.playFocusTick(nextVal, state.soundEnabled);
                          updateState({ prescriptionStrength: nextVal });
                        }}
                        className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono hover:bg-slate-700 active:scale-95 transition-all text-xs"
                        title="Decrease -0.25 D"
                      >
                        -0.25
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = Math.min(6.0, Number((state.prescriptionStrength + 0.25).toFixed(2)));
                          opticalSound.playFocusTick(nextVal, state.soundEnabled);
                          updateState({ prescriptionStrength: nextVal });
                        }}
                        className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono hover:bg-slate-700 active:scale-95 transition-all text-xs"
                        title="Increase +0.25 D"
                      >
                        +0.25
                      </button>
                    </div>
                  </div>

                  {/* Prescription Slider */}
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>-8.00 D (Myopia)</span>
                      <span>0.00 D (Plano)</span>
                      <span>+6.00 D (Reading)</span>
                    </div>
                    <input
                      type="range"
                      min="-8.0"
                      max="6.0"
                      step="0.25"
                      value={state.prescriptionStrength}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        opticalSound.playFocusTick(val, state.soundEnabled);
                        updateState({ prescriptionStrength: val });
                      }}
                      className="w-full accent-emerald-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/80 text-[11px] text-slate-300 leading-relaxed">
                    {getPrescriptionDiagnosis(state.prescriptionStrength)}
                  </div>

                  {/* Quick Diopter Steppers */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                      Standard Prescription Glasses Targets
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[0.0, 1.0, 1.5, 2.0, 2.5, 3.5, -1.5, -3.0].map((diopter) => (
                        <button
                          key={diopter}
                          type="button"
                          onClick={() => {
                            opticalSound.playFocusTick(diopter, state.soundEnabled);
                            updateState({ prescriptionStrength: diopter });
                          }}
                          className={`px-2 py-1 rounded-lg border font-mono text-[10px] transition-colors ${
                            state.prescriptionStrength === diopter
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {diopter === 0 ? 'Plano 0.0' : `${diopter > 0 ? '+' : ''}${diopter.toFixed(1)}D`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Acuity Sharpness Toggle */}
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white text-[11px]">Subpixel Acuity Crispening</div>
                      <div className="text-[10px] text-slate-400">
                        Optimizes letter edge rendering for high-resolution screens.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !state.acuitySharpness;
                        opticalSound.playClick(state.soundEnabled);
                        updateState({ acuitySharpness: next });
                      }}
                      className={`w-11 h-6 rounded-full transition-colors p-1 flex items-center ${
                        state.acuitySharpness ? 'bg-emerald-500 justify-end' : 'bg-slate-800 justify-start'
                      }`}
                    >
                      <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 4: 12-COLOR OPTICAL INVISIBLE SPECTRUM (LUMBROS.ME) */}
              {state.activeTab === 'spectrum' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        12-Color Optical Invisible Spectrum
                      </label>
                      <span className="text-[10px] text-emerald-400 font-mono font-bold">
                        {state.spectrumWavelength > 0 ? `${state.spectrumWavelength} nm` : state.spectrumWavelength === -1 ? 'Dynamic Prism' : 'Plano'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {LUMBROS_SPECTRUM_BANDS.map((band) => {
                        const isSelected = state.spectrumWavelength === band.wavelength;
                        return (
                          <button
                            key={band.wavelength}
                            type="button"
                            onClick={() => {
                              opticalSound.playSpectrumChime(band.wavelength, state.soundEnabled);
                              updateState({ spectrumWavelength: band.wavelength });
                            }}
                            className={`p-2 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between ${
                              isSelected
                                ? 'border-white bg-slate-900 shadow-md ring-1 ring-white/50'
                                : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              <span
                                className="w-3 h-3 rounded-full flex-shrink-0 shadow-sm"
                                style={{ backgroundColor: band.colorHex }}
                              />
                              <span className="text-[10px] font-bold truncate text-white">
                                {band.wavelength > 0 ? `${band.wavelength}nm` : band.wavelength === -1 ? 'Prism' : 'Plano'}
                              </span>
                            </div>
                            <span className="text-[9px] text-slate-400 truncate">{band.tag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Band Details */}
                  <div
                    className="p-3 rounded-2xl border text-[11px] leading-relaxed transition-all"
                    style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.65)',
                      borderColor: activeBand.colorHex,
                    }}
                  >
                    <div className="font-bold flex items-center justify-between mb-1" style={{ color: activeBand.colorHex }}>
                      <span>{activeBand.name}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/10 uppercase tracking-wider font-mono">
                        {activeBand.tag}
                      </span>
                    </div>
                    <div className="text-slate-300 text-[10px]">{activeBand.description}</div>
                  </div>

                  {/* Spectrum Intensity Slider */}
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Spectrum Filter Intensity</span>
                      <span className="font-mono text-emerald-400">{state.spectrumIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={state.spectrumIntensity}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        updateState({ spectrumIntensity: val });
                      }}
                      className="w-full accent-emerald-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                    />
                  </div>

                  {/* Accessibility CVD Assist */}
                  <div className="pt-2 border-t border-slate-800">
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                      Color Vision Deficiency (CVD) Assistance
                    </label>
                    <select
                      value={state.colorVisionAssist}
                      onChange={(e) => {
                        opticalSound.playClick(state.soundEnabled);
                        updateState({ colorVisionAssist: e.target.value as ColorVisionAssist });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-emerald-400"
                    >
                      <option value="none">Standard Trichromatic (Full Color)</option>
                      <option value="deuteranopia">Deuteranopia Assist (Green Contrast Shift)</option>
                      <option value="protanopia">Protanopia Assist (Red Luminance Shift)</option>
                      <option value="tritanopia">Tritanopia Assist (Blue-Yellow Separation)</option>
                      <option value="monochrome">High-Contrast Achromatopsia (Monochrome)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* TAB 5: GLASS & TRANSPARENCY */}
              {state.activeTab === 'glass' && (
                <div className="space-y-4">
                  {/* Transparency Slider */}
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Glass Transparency (Translucency)</span>
                      <span className="font-mono text-emerald-400">{state.transparency}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="90"
                      value={state.transparency}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        updateState({ transparency: val });
                      }}
                      className="w-full accent-emerald-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                    />
                    <div className="flex justify-between text-[9px] text-slate-500 mt-1">
                      <span>Solid Opaque</span>
                      <span>Frosted Ultra-Glass</span>
                    </div>
                  </div>

                  {/* Backdrop Blur Slider */}
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Optical Backdrop Blur</span>
                      <span className="font-mono text-emerald-400">{state.backdropBlur} px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={state.backdropBlur}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        updateState({ backdropBlur: val });
                      }}
                      className="w-full accent-emerald-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                    />
                    <div className="flex justify-between text-[9px] text-slate-500 mt-1">
                      <span>0px (Crisp Underlay)</span>
                      <span>30px (Deep Frost)</span>
                    </div>
                  </div>

                  {/* Refractive Glass Highlight */}
                  <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white text-[11px]">Glass Refraction Highlight</div>
                      <div className="text-[10px] text-slate-400">
                        Adds an optical lens sheen to cards and modals.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !state.glassRefraction;
                        opticalSound.playClick(state.soundEnabled);
                        updateState({ glassRefraction: next });
                      }}
                      className={`w-11 h-6 rounded-full transition-colors p-1 flex items-center ${
                        state.glassRefraction ? 'bg-emerald-500 justify-end' : 'bg-slate-800 justify-start'
                      }`}
                    >
                      <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SNELLEN VISUAL ACUITY TEST & LIVE PREVIEW ACCORDION */}
            <div className="border-t border-slate-800 bg-slate-900/70 p-3">
              <button
                type="button"
                onClick={() => {
                  opticalSound.playClick(state.soundEnabled);
                  setShowSnellenChart(!showSnellenChart);
                }}
                className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Interactive Visual Acuity Preview</span>
                </div>
                {showSnellenChart ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showSnellenChart && (
                <div
                  className="mt-2.5 p-3 rounded-xl border border-slate-800 bg-black/60 text-center font-mono select-none overflow-hidden transition-all"
                  style={{
                    color: activeBand.colorHex,
                    letterSpacing: state.prescriptionStrength > 0 ? `${(state.prescriptionStrength * 0.4).toFixed(1)}px` : 'normal',
                  }}
                >
                  <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-1">
                    Snellen 20/20 Acuity Calibration Line
                  </div>
                  <div className="text-xl font-extrabold tracking-widest">
                    L U M B R O S
                  </div>
                  <div className="text-sm font-bold tracking-wider mt-0.5">
                    5 3 2 n m • O P T I C S
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 font-sans">
                    Real Estate CRM Operating System • Vision Compensated
                  </div>
                </div>
              )}
            </div>

            {/* Footer Status Bar */}
            <footer className="px-4 py-2 border-t border-slate-800/80 bg-slate-950 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Lumbros Optical Engine v2.0</span>
              <span>Alt+O to toggle</span>
            </footer>
          </div>
        )}
      </aside>
    </>
  );
}
