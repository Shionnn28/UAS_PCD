'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import { Crop, Cpu, Layers, RotateCcw, AlertCircle, ImageOff } from 'lucide-react';
import { WorkbenchHeader } from './WorkbenchHeader';
import {
  DEFAULT_CCTV_FILENAME,
  DEFAULT_CCTV_IMAGE,
  DEFAULT_LATENCY_MS,
  DEFAULT_SLOTS,
  ParkingSlot,
} from '@/lib/parking-data';

type ViewMode = 'composite' | 'roi' | 'original';
type FilterMode = 'all' | 'vacant' | 'occupied';

const STATUS_STYLE = {
  vacant: {
    stroke: '#15803D',
    fill: '#15803D',
    badgeBg: 'bg-slot-vacant-container',
    badgeText: 'text-on-slot-vacant-container',
    dot: 'bg-slot-vacant',
  },
  occupied: {
    stroke: '#DC2626',
    fill: '#DC2626',
    badgeBg: 'bg-slot-occupied-container',
    badgeText: 'text-on-slot-occupied-container',
    dot: 'bg-slot-occupied',
  },
} as const;

export function ParkingWorkbench() {
  const [viewMode, setViewMode] = useState<ViewMode>('composite');
  const [activeFilter, setActiveFilter] = useState<FilterMode>('all');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);

  const [imageSrc, setImageSrc] = useState<string>(DEFAULT_CCTV_IMAGE);
  const [filename, setFilename] = useState<string>(DEFAULT_CCTV_FILENAME);
  const [isCustomImage, setIsCustomImage] = useState<boolean>(false);
  const [imageLoadError, setImageLoadError] = useState<boolean>(false);

  const [slots, setSlots] = useState<ParkingSlot[]>(DEFAULT_SLOTS);
  const [latencyMs, setLatencyMs] = useState<number>(DEFAULT_LATENCY_MS);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [customPayload, setCustomPayload] = useState<{
    imageBase64: string;
    mimeType: string;
    filename: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const hoveredSlot = useMemo(
    () => slots.find((s) => s.id === hoveredSlotId) ?? null,
    [slots, hoveredSlotId]
  );

  const filteredSlots = useMemo(() => {
    if (activeFilter === 'all') return slots;
    return slots.filter((s) => s.status === activeFilter);
  }, [slots, activeFilter]);

  const { vacantCount, occupiedCount, freePct, occupiedPct, meanConfidence } = useMemo(() => {
    const total = slots.length;
    const vacant = slots.filter((s) => s.status === 'vacant').length;
    const occupied = total - vacant;
    const freePercent = total > 0 ? ((vacant / total) * 100).toFixed(1) : '0.0';
    const occPercent = total > 0 ? ((occupied / total) * 100).toFixed(1) : '0.0';
    const avgConf =
      total > 0
        ? (slots.reduce((acc, s) => acc + s.confNum, 0) / total).toFixed(1)
        : '0.0';
    return {
      vacantCount: vacant,
      occupiedCount: occupied,
      freePct: freePercent,
      occupiedPct: occPercent,
      meanConfidence: avgConf,
    };
  }, [slots]);

  const analyzeCustomImage = useCallback(
    async (payload: { imageBase64: string; mimeType: string; filename: string }) => {
      setIsAnalyzing(true);
      setAnalysisError(null);
      setViewMode('roi');
      setSelectedSlotId(null);

      try {
        const res = await fetch('/api/analyze-parking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          error?: string;
          slots?: ParkingSlot[];
          latencyMs?: number;
        };

        if (!res.ok || !data.slots) {
          throw new Error(data.error || 'Failed to segment parking slots from uploaded image.');
        }

        setSlots(data.slots);
        setLatencyMs(data.latencyMs ?? 120);
        setViewMode('composite');
      } catch (err) {
        setAnalysisError(
          err instanceof Error ? err.message : 'Unable to run Auto-ROI analysis on this image.'
        );
        setViewMode('original');
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setFilename(file.name);
    setIsCustomImage(true);
    setImageLoadError(false);
    setAnalysisError(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl !== 'string') return;
      setImageSrc(dataUrl);

      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      const mimeType = file.type || 'image/jpeg';
      const payload = { imageBase64: base64, mimeType, filename: file.name };
      setCustomPayload(payload);
      void analyzeCustomImage(payload);
    };
    reader.readAsDataURL(file);
  };

  const handleRunAutoRoi = () => {
    if (isAnalyzing) return;

    if (isCustomImage && customPayload) {
      void analyzeCustomImage(customPayload);
      return;
    }

    // Default CAM-07 preset: step through ROI segmentation -> Binary Composite
    setIsAnalyzing(true);
    setAnalysisError(null);
    setViewMode('roi');
    setTimeout(() => {
      setViewMode('composite');
      setIsAnalyzing(false);
    }, 450);
  };

  const handleResetDefault = () => {
    setImageSrc(DEFAULT_CCTV_IMAGE);
    setFilename(DEFAULT_CCTV_FILENAME);
    setIsCustomImage(false);
    setCustomPayload(null);
    setSlots(DEFAULT_SLOTS);
    setLatencyMs(DEFAULT_LATENCY_MS);
    setSelectedSlotId(null);
    setHoveredSlotId(null);
    setAnalysisError(null);
    setImageLoadError(false);
    setViewMode('composite');
    setActiveFilter('all');
  };

  const toggleSlotSelection = (slotId: string, scrollIntoList: boolean) => {
    const next = selectedSlotId === slotId ? null : slotId;
    setSelectedSlotId(next);
    if (next && scrollIntoList) {
      const cardEl = cardRefs.current[next];
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload CCTV Parking Lot Image"
      />

      <WorkbenchHeader
        activeRoute="workbench"
        activeFilename={filename}
        isAnalyzing={isAnalyzing}
        onUploadClick={() => fileInputRef.current?.click()}
        onRunAutoRoi={handleRunAutoRoi}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Stage: Full-Frame Composite Viewer (8 cols) */}
        <section
          className="lg:col-span-8 flex flex-col gap-4"
          aria-label="Parking lot detection stage"
        >
          {/* Stage Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 bg-light-surface-container p-1 rounded-lg"
                role="group"
                aria-label="Visualization mode"
              >
                {(
                  [
                    { id: 'composite', label: 'Binary Composite' },
                    { id: 'roi', label: 'Auto-ROI Boxes' },
                    { id: 'original', label: 'Original CCTV' },
                  ] as const
                ).map((mode) => {
                  const active = viewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setViewMode(mode.id)}
                      className={`px-3.5 py-1.5 rounded text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {isCustomImage && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset CAM-07</span>
                </button>
              )}
            </div>

            {/* Binary Color Legend */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slot-vacant shrink-0" aria-hidden="true" />
                <span className="text-[12px] leading-[16px] font-medium text-light-on-surface whitespace-nowrap">
                  Vacant (0)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slot-occupied shrink-0" aria-hidden="true" />
                <span className="text-[12px] leading-[16px] font-medium text-light-on-surface whitespace-nowrap">
                  Occupied (1)
                </span>
              </div>
            </div>
          </div>

          {/* API Error Banner (if custom upload inference fails) */}
          {analysisError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 bg-light-error-container text-light-on-error-container border border-light-error/30 rounded-xl px-4 py-3 text-[13px]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{analysisError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {customPayload && (
                  <button
                    type="button"
                    onClick={() => void analyzeCustomImage(customPayload)}
                    className="px-3 py-1 rounded bg-light-error text-light-on-error text-[12px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    Retry Auto-ROI
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="px-3 py-1 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant text-[12px] font-medium whitespace-nowrap cursor-pointer"
                >
                  Restore CAM-07
                </button>
              </div>
            </div>
          )}

          {/* Composited Parking Lot Image Canvas */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-2 shadow-sm">
            <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-light-surface-container">
              {!imageLoadError ? (
                <Image
                  src={imageSrc}
                  alt="High-angle CCTV view of outdoor parking lot with automatic ROI slot classification"
                  fill
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  priority
                  referrerPolicy="no-referrer"
                  onError={() => setImageLoadError(true)}
                  className="object-cover block"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-light-on-surface-variant p-6 text-center">
                  <ImageOff className="w-8 h-8 opacity-60" aria-hidden="true" />
                  <p className="text-[14px] font-medium">CCTV Frame Preview Unavailable</p>
                  <p className="text-[12px] max-w-sm">
                    Upload a local CCTV parking lot image to inspect Auto-ROI segmentation and binary occupancy overlays.
                  </p>
                </div>
              )}

              {/* SVG Automatic ROI + Binary Classification Overlay */}
              {viewMode !== 'original' && !isAnalyzing && (
                <svg
                  viewBox="0 0 1000 562.5"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full"
                  aria-label="Detected parking slot overlays"
                >
                  {slots.map((slot) => {
                    const st = STATUS_STYLE[slot.status];
                    const isSelected = selectedSlotId === slot.id;
                    const isComposite = viewMode === 'composite';

                    return (
                      <g
                        key={slot.id}
                        onMouseEnter={() => setHoveredSlotId(slot.id)}
                        onMouseLeave={() =>
                          setHoveredSlotId((curr) => (curr === slot.id ? null : curr))
                        }
                        onClick={() => toggleSlotSelection(slot.id, true)}
                      >
                        <rect
                          x={slot.x}
                          y={slot.y}
                          width={slot.w}
                          height={slot.h}
                          rx={4}
                          className="roi-poly"
                          fill={isComposite ? st.fill : '#00288E'}
                          fillOpacity={
                            isComposite
                              ? isSelected
                                ? 0.45
                                : 0.28
                              : isSelected
                                ? 0.22
                                : 0.08
                          }
                          stroke={isComposite ? st.stroke : '#FFFFFF'}
                          strokeWidth={
                            isComposite ? (isSelected ? 4 : 2.5) : isSelected ? 3.5 : 2
                          }
                          strokeDasharray={isComposite ? undefined : '6 4'}
                        />
                        <rect
                          x={slot.x + 4}
                          y={slot.y + 4}
                          width={44}
                          height={18}
                          rx={3}
                          fill={isComposite ? st.stroke : '#1B1C1A'}
                          fillOpacity={0.9}
                          className="pointer-events-none"
                        />
                        <text
                          x={slot.x + 26}
                          y={slot.y + 16}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontFamily="var(--font-space-mono), monospace"
                          fontSize={11}
                          fontWeight={700}
                          className="pointer-events-none"
                        >
                          {slot.id}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* Segmentation Scan Overlay while running Auto-ROI */}
              {isAnalyzing && (
                <div className="absolute inset-0 bg-light-primary/10 backdrop-blur-[1px] flex flex-col justify-between pointer-events-none">
                  <motion.div
                    initial={{ y: '0%' }}
                    animate={{ y: ['0%', '92%', '0%'] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="h-1 w-full bg-light-primary shadow-[0_0_16px_rgba(0,40,142,0.8)]"
                  />
                  <div className="m-4 self-start bg-light-inverse-surface text-light-inverse-on-surface px-3 py-1.5 rounded-lg font-mono text-[12px] shadow-md">
                    Running Auto-ROI segmentation &amp; binary classification...
                  </div>
                </div>
              )}

              {/* Active Slot Floating Readout */}
              {hoveredSlot && !isAnalyzing && (
                <div className="absolute bottom-4 left-4 bg-light-inverse-surface text-light-inverse-on-surface px-4 py-2 rounded-lg shadow-md pointer-events-none flex items-center gap-2">
                  <span className="font-mono text-[13px] leading-[18px] font-bold tabular-nums">
                    SLOT {hoveredSlot.id}
                  </span>
                  <span className="text-[12px] leading-[16px] font-medium tabular-nums">
                    {hoveredSlot.label} · {hoveredSlot.conf} conf
                  </span>
                </div>
              )}
            </div>
          </article>

          {/* Automatic Pipeline Telemetry Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                  Step 1 · Auto-ROI
                </span>
                <Crop className="w-4 h-4 text-light-primary" aria-hidden="true" />
              </div>
              <p className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface tabular-nums">
                {slots.length} Slots Cropped
              </p>
              <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                Segmented without manual boxes
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                  Step 2 · Model Inference
                </span>
                <Cpu className="w-4 h-4 text-light-primary" aria-hidden="true" />
              </div>
              <p className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface tabular-nums">
                {latencyMs} ms / frame
              </p>
              <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
                Mean confidence {meanConfidence}%
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                  Step 3 · Composite
                </span>
                <Layers className="w-4 h-4 text-slot-vacant" aria-hidden="true" />
              </div>
              <p className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface tabular-nums">
                {vacantCount} Open {vacantCount === 1 ? 'Space' : 'Spaces'}
              </p>
              <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                Reassembled binary color map
              </p>
            </article>
          </div>
        </section>

        {/* Right Inspector: Binary Summary & Cropped ROI Slots (4 cols) */}
        <aside
          className="lg:col-span-4 flex flex-col gap-4"
          aria-label="Occupancy summary and cropped ROI inspector"
        >
          {/* Binary Occupancy Breakdown Card */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                  Lot Occupancy
                </h2>
                <p className="text-[12px] leading-[18px] text-light-on-surface-variant truncate">
                  {isCustomImage ? filename : 'High-angle CAM-07'} · {slots.length} detected ROIs
                </p>
              </div>
              <span className="font-headline text-[24px] leading-[30px] font-semibold text-light-primary tabular-nums whitespace-nowrap shrink-0">
                {freePct}% Free
              </span>
            </header>

            {/* Binary Distribution Bar */}
            <div
              className="w-full h-3 rounded-full overflow-hidden flex bg-light-surface-container"
              aria-label="Binary occupancy distribution bar"
            >
              <div
                className="bg-slot-vacant h-full transition-all duration-200"
                style={{ width: `${freePct}%` }}
                title={`Vacant (0): ${vacantCount}`}
              />
              <div
                className="bg-slot-occupied h-full transition-all duration-200"
                style={{ width: `${occupiedPct}%` }}
                title={`Occupied (1): ${occupiedCount}`}
              />
            </div>

            {/* Binary Metric Grid */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-slot-vacant-container text-on-slot-vacant-container flex items-center justify-between">
                <span className="text-[12px] leading-[16px] font-medium">Vacant (0)</span>
                <span className="font-mono text-[13px] leading-[18px] font-bold tabular-nums">
                  {vacantCount}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slot-occupied-container text-on-slot-occupied-container flex items-center justify-between">
                <span className="text-[12px] leading-[16px] font-medium">Occupied (1)</span>
                <span className="font-mono text-[13px] leading-[18px] font-bold tabular-nums">
                  {occupiedCount}
                </span>
              </div>
            </div>
          </article>

          {/* Cropped ROI Slot Inspector */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                  Cropped ROI Patches
                </h2>
                <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                  Click a cropped slot to locate on canvas
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full bg-light-primary text-light-on-primary font-mono text-[11px] leading-[16px] tabular-nums shrink-0"
              >
                {filteredSlots.length}
              </span>
            </header>

            {/* Filter Chips */}
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter slots by binary occupancy"
            >
              {(
                [
                  { id: 'all', label: 'All', dotClass: null },
                  { id: 'vacant', label: 'Vacant (0)', dotClass: 'bg-slot-vacant' },
                  { id: 'occupied', label: 'Occupied (1)', dotClass: 'bg-slot-occupied' },
                ] as const
              ).map((chip) => {
                const active = activeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(chip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    {chip.dotClass && (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          active ? 'bg-light-on-primary' : chip.dotClass
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Cropped-ROI Cards Container */}
            <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
              {filteredSlots.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-light-on-surface-variant">
                  No parking slots match the selected filter.
                </div>
              ) : (
                filteredSlots.map((slot) => {
                  const st = STATUS_STYLE[slot.status];
                  const isSelected = selectedSlotId === slot.id;

                  return (
                    <div
                      key={slot.id}
                      ref={(el) => {
                        cardRefs.current[slot.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleSlotSelection(slot.id, false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleSlotSelection(slot.id, false);
                        }
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors duration-120 cursor-pointer ${
                        isSelected
                          ? 'border-light-primary bg-light-surface-container-low'
                          : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary hover:bg-light-surface-container-low'
                      }`}
                    >
                      {/* Cropped Slot Thumbnail */}
                      {slot.bgPos && slot.bgSize && !isCustomImage ? (
                        <div
                          className="w-16 h-12 rounded shrink-0 border border-light-outline-variant bg-no-repeat bg-light-surface-container"
                          style={{
                            backgroundImage: `url('${imageSrc}')`,
                            backgroundPosition: slot.bgPos,
                            backgroundSize: slot.bgSize,
                          }}
                          aria-hidden="true"
                        />
                      ) : (
                        <div
                          className="w-16 h-12 rounded shrink-0 border border-light-outline-variant bg-no-repeat bg-light-surface-container"
                          style={{
                            backgroundImage: `url('${imageSrc}')`,
                            backgroundSize: `${(1000 / Math.max(1, slot.w)) * 100}% ${(562.5 / Math.max(1, slot.h)) * 100}%`,
                            backgroundPosition: `${
                              1000 - slot.w > 0 ? (slot.x / (1000 - slot.w)) * 100 : 0
                            }% ${562.5 - slot.h > 0 ? (slot.y / (562.5 - slot.h)) * 100 : 0}%`,
                          }}
                          aria-hidden="true"
                        />
                      )}

                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[13px] leading-[18px] font-bold text-light-on-surface tabular-nums">
                            SLOT {slot.id}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${st.badgeBg} ${st.badgeText} text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${st.dot}`}
                              aria-hidden="true"
                            />
                            <span>{slot.label}</span>
                          </span>
                        </div>
                        <span className="font-mono text-[11px] leading-[16px] text-light-on-surface-variant tabular-nums">
                          Class: {slot.classVal} · Conf: {slot.conf}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>
        </aside>
      </main>
    </div>
  );
}
