'use client';

import { useState, useRef, useMemo } from 'react';
import {
  FileUp,
  FileCode2,
  SquareDashedMousePointer,
  ScanSearch,
  Trash2,
  Undo2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Layers,
  Cpu,
  Play,
} from 'lucide-react';
import { WorkbenchHeader } from './WorkbenchHeader';
import type { FrameSummary, ParkingSlot } from '@/lib/parking-data';

type WorkspaceMode = 'parking-frame' | 'single-patch';
type RoiSource = 'xml-rois' | 'manual-rois';
type SlotFilter = 'all' | 'vacant' | 'occupied' | 'mismatches';

interface ManualBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface InferenceApiResponse {
  engine: string;
  mode: string;
  filename: string;
  imageWidth: number;
  imageHeight: number;
  latencyMs: number;
  featureDim: number;
  summary: FrameSummary;
  slots: ParkingSlot[];
  error?: string;
}

export function ParkingWorkbench() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('parking-frame');
  const [roiSource, setRoiSource] = useState<RoiSource>('xml-rois');

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFilename, setImageFilename] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });

  const [xmlContent, setXmlContent] = useState<string>('');
  const [xmlFilename, setXmlFilename] = useState<string>('');

  const [manualBoxes, setManualBoxes] = useState<ManualBox[]>([]);
  const [draftBox, setDraftBox] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(
    null
  );

  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [summary, setSummary] = useState<FrameSummary | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [engineLabel, setEngineLabel] = useState<string>('Kaggle SVM (RBF · 796 PCD)');

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [showOverlays, setShowOverlays] = useState<boolean>(true);
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all');

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const xmlInputRef = useRef<HTMLInputElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const handleModeSwitch = (nextMode: WorkspaceMode) => {
    setWorkspaceMode(nextMode);
    setSlots([]);
    setSummary(null);
    setSelectedSlotId(null);
    setErrorMessage(null);
    setDraftBox(null);
  };

  const handleRoiSourceSwitch = (nextSource: RoiSource) => {
    setRoiSource(nextSource);
    setSlots([]);
    setSummary(null);
    setSelectedSlotId(null);
    setErrorMessage(null);
    setDraftBox(null);
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setSlots([]);
    setSummary(null);
    setSelectedSlotId(null);
    setManualBoxes([]);
    setImageFilename(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      const img = new window.Image();
      img.onload = () => {
        setNaturalSize({ w: img.naturalWidth || 1280, h: img.naturalHeight || 720 });
        setImageDataUrl(dataUrl);
      };
      img.onerror = () => {
        setErrorMessage('Could not decode the uploaded image file. Please select a valid JPG or PNG.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleXmlFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setXmlFilename(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setXmlContent(text);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = Math.max(0, Math.min(naturalSize.w, ((clientX - rect.left) / rect.width) * naturalSize.w));
    const y = Math.max(0, Math.min(naturalSize.h, ((clientY - rect.top) / rect.height) * naturalSize.h));
    return { x, y };
  };

  const isManualDrawActive = workspaceMode === 'parking-frame' && roiSource === 'manual-rois' && Boolean(imageDataUrl);

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isManualDrawActive || isAnalyzing) return;
    if ((e.target as Element).closest('[data-slot-overlay="true"]')) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftBox({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draftBox) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    setDraftBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
  };

  const handleCanvasPointerUp = () => {
    if (!draftBox) return;
    const x = Math.min(draftBox.startX, draftBox.curX);
    const y = Math.min(draftBox.startY, draftBox.curY);
    const w = Math.abs(draftBox.curX - draftBox.startX);
    const h = Math.abs(draftBox.curY - draftBox.startY);
    setDraftBox(null);

    if (w >= 10 && h >= 10) {
      const nextId = `R-${String(manualBoxes.length + 1).padStart(2, '0')}`;
      setManualBoxes((prev) => [...prev, { id: nextId, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }]);
      setSlots([]);
      setSummary(null);
      setSelectedSlotId(null);
    }
  };

  const canRunInference = useMemo(() => {
    if (!imageDataUrl || isAnalyzing) return false;
    if (workspaceMode === 'single-patch') return true;
    if (roiSource === 'xml-rois') return xmlContent.trim().length > 0;
    return manualBoxes.length > 0;
  }, [imageDataUrl, isAnalyzing, workspaceMode, roiSource, xmlContent, manualBoxes.length]);

  const runInference = async () => {
    if (!imageDataUrl) {
      setErrorMessage('Please upload an image first.');
      return;
    }

    const mode = workspaceMode === 'single-patch' ? 'single-patch' : roiSource;
    if (mode === 'xml-rois' && !xmlContent.trim()) {
      setErrorMessage('Please upload a matching PKLot XML file before running SVM classification.');
      return;
    }
    if (mode === 'manual-rois' && manualBoxes.length === 0) {
      setErrorMessage('Draw at least one ROI box on the parking frame before running SVM classification.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const payload: Record<string, unknown> = {
        imageBase64: imageDataUrl,
        filename: imageFilename || 'uploaded_image.jpg',
        mode,
      };
      if (mode === 'xml-rois') {
        payload.xmlContent = xmlContent;
      } else if (mode === 'manual-rois') {
        payload.roiBoxes = manualBoxes;
        payload.coordSpace = 'pixels';
      }

      const res = await fetch('/api/analyze-parking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<InferenceApiResponse>;
      if (!res.ok || !Array.isArray(data.slots)) {
        throw new Error(data.error || `Inference failed with HTTP ${res.status}.`);
      }

      setSlots(data.slots);
      setSummary(data.summary ?? null);
      setLatencyMs(data.latencyMs ?? null);
      setEngineLabel(data.engine || 'Kaggle SVM (RBF · 796 PCD)');
      if (data.imageWidth && data.imageHeight) {
        setNaturalSize({ w: data.imageWidth, h: data.imageHeight });
      }
      setSelectedSlotId(data.slots[0]?.id ?? null);
      setSlotFilter('all');
    } catch (err) {
      setSlots([]);
      setSummary(null);
      setSelectedSlotId(null);
      setErrorMessage(err instanceof Error ? err.message : 'SVM inference request failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const filteredSlots = useMemo(() => {
    if (slotFilter === 'vacant') return slots.filter((s) => s.classVal === 0);
    if (slotFilter === 'occupied') return slots.filter((s) => s.classVal === 1);
    if (slotFilter === 'mismatches') return slots.filter((s) => s.isCorrect === false);
    return slots;
  }, [slots, slotFilter]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) ?? null,
    [slots, selectedSlotId]
  );

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <WorkbenchHeader
        activeRoute="workbench"
        activeFilename={imageFilename || undefined}
        isAnalyzing={isAnalyzing}
        canRun={canRunInference}
        onUploadClick={() => imageInputRef.current?.click()}
        onRunInference={runInference}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleImageFileChange}
        className="hidden"
        aria-label="Upload parking image"
        data-testid="image-file-input"
      />
      <input
        ref={xmlInputRef}
        type="file"
        accept=".xml,text/xml,application/xml"
        onChange={handleXmlFileChange}
        className="hidden"
        aria-label="Upload PKLot XML annotation"
        data-testid="xml-file-input"
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 flex flex-col gap-5">
        {/* Mode & ROI Source Control Bar */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Workspace Mode Switch */}
            <div className="inline-flex items-center gap-1 bg-light-surface-container p-1 rounded-lg" role="tablist" aria-label="Workspace mode">
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === 'parking-frame'}
                onClick={() => handleModeSwitch('parking-frame')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[13px] font-medium transition-colors cursor-pointer ${
                  workspaceMode === 'parking-frame'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Parking Frame</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === 'single-patch'}
                onClick={() => handleModeSwitch('single-patch')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[13px] font-medium transition-colors cursor-pointer ${
                  workspaceMode === 'single-patch'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <ScanSearch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Single Patch</span>
              </button>
            </div>

            {/* ROI Source Selector (only in Parking Frame mode) */}
            {workspaceMode === 'parking-frame' ? (
              <div className="flex flex-wrap items-center gap-2 pl-2 border-l border-light-outline-variant">
                <span className="text-[12px] font-medium text-light-on-surface-variant">ROI Source:</span>
                <button
                  type="button"
                  onClick={() => handleRoiSourceSwitch('xml-rois')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                    roiSource === 'xml-rois'
                      ? 'bg-light-primary/10 border-light-primary text-light-primary'
                      : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload XML PKLot</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoiSourceSwitch('manual-rois')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                    roiSource === 'manual-rois'
                      ? 'bg-light-primary/10 border-light-primary text-light-primary'
                      : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <SquareDashedMousePointer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Manual ROI</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Right Context Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {workspaceMode === 'parking-frame' && roiSource === 'xml-rois' ? (
              <button
                type="button"
                onClick={() => xmlInputRef.current?.click()}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
              >
                <FileCode2 className="w-4 h-4 text-light-primary" aria-hidden="true" />
                <span>{xmlFilename ? `XML: ${xmlFilename}` : 'Upload PKLot XML'}</span>
              </button>
            ) : null}

            {workspaceMode === 'parking-frame' && roiSource === 'manual-rois' ? (
              <>
                <span className="font-mono text-[12px] text-light-on-surface-variant px-2">
                  {manualBoxes.length} box{manualBoxes.length === 1 ? '' : 'es'} drawn
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setManualBoxes((prev) => prev.slice(0, -1));
                    setSlots([]);
                    setSummary(null);
                  }}
                  disabled={manualBoxes.length === 0 || isAnalyzing}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant text-[12px] font-medium text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManualBoxes([]);
                    setSlots([]);
                    setSummary(null);
                    setSelectedSlotId(null);
                  }}
                  disabled={manualBoxes.length === 0 || isAnalyzing}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant text-[12px] font-medium text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear Boxes</span>
                </button>
              </>
            ) : null}

            {slots.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowOverlays((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant text-[12px] font-medium text-light-on-surface hover:bg-light-surface-container cursor-pointer"
              >
                {showOverlays ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{showOverlays ? 'Hide Overlays' : 'Show Overlays'}</span>
              </button>
            ) : null}
          </div>
        </section>

        {/* Error Banner */}
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-slot-occupied/40 bg-slot-occupied/10 px-4 py-3 flex items-start gap-3 text-light-on-surface"
          >
            <AlertTriangle className="w-5 h-5 text-slot-occupied shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[13px] leading-[19px]">
              <p className="font-semibold text-slot-occupied">Inference Error</p>
              <p className="text-light-on-surface-variant">{errorMessage}</p>
            </div>
          </div>
        ) : null}

        {/* Per-Frame Evaluation Summary Strip */}
        {summary ? (
          <section
            aria-label="Per-frame evaluation summary"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
          >
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">Total Slots</p>
              <p className="font-headline text-[22px] font-semibold text-light-on-surface tabular-nums">
                {summary.totalSlots}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">Vacant (0)</p>
              <p className="font-headline text-[22px] font-semibold text-slot-vacant tabular-nums">
                {summary.vacantCount}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">Occupied (1)</p>
              <p className="font-headline text-[22px] font-semibold text-slot-occupied tabular-nums">
                {summary.occupiedCount}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">Frame Accuracy</p>
              <p className="font-headline text-[22px] font-semibold text-light-primary tabular-nums">
                {summary.accuracyPct !== null ? `${summary.accuracyPct.toFixed(1)}%` : 'N/A'}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">Mismatches</p>
              <p
                className={`font-headline text-[22px] font-semibold tabular-nums ${
                  summary.mismatchCount > 0 ? 'text-amber-600' : 'text-slot-vacant'
                }`}
              >
                {summary.groundTruthCount > 0 ? summary.mismatchCount : '—'}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-light-on-surface-variant">SVM Latency</p>
              <p className="font-headline text-[22px] font-semibold text-light-on-surface tabular-nums">
                {latencyMs !== null ? `${latencyMs} ms` : '—'}
              </p>
            </div>
          </section>
        ) : null}

        {/* Main 2-Column Workspace: Canvas + PCD Pipeline Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Canvas Area */}
          <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-light-primary" aria-hidden="true" />
                <span className="text-[13px] font-semibold text-light-on-surface">
                  {workspaceMode === 'single-patch'
                    ? 'Single Slot Patch Canvas'
                    : roiSource === 'xml-rois'
                      ? 'Parking Frame · PKLot XML Polygons'
                      : 'Parking Frame · Manual ROI Drawing'}
                </span>
              </div>

              {slots.length > 0 ? (
                <div className="flex items-center gap-1">
                  {(['all', 'vacant', 'occupied', ...(summary && summary.groundTruthCount > 0 ? ['mismatches'] : [])] as SlotFilter[]).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSlotFilter(f)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                          slotFilter === f
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {f}
                      </button>
                    )
                  )}
                </div>
              ) : null}
            </div>

            {!imageDataUrl ? (
              <div className="p-12 flex flex-col items-center justify-center text-center gap-4 min-h-[420px]">
                <div className="w-14 h-14 rounded-2xl bg-light-surface-container flex items-center justify-center text-light-primary">
                  <FileUp className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-1">
                  <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                    {workspaceMode === 'single-patch'
                      ? 'Upload a Single Parking Slot Patch'
                      : 'Upload a Parking Frame Image'}
                  </h2>
                  <p className="text-[13px] text-light-on-surface-variant">
                    {workspaceMode === 'single-patch'
                      ? 'Upload a cropped parking bay image to classify it directly with the 796-feature OpenCV + RBF SVM pipeline.'
                      : 'Upload a parking lot frame (.jpg/.png), then either attach a matching PKLot .xml annotation or draw Manual ROI boxes.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-[14px] font-medium hover:bg-light-primary-container transition-colors cursor-pointer"
                >
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  <span>{workspaceMode === 'single-patch' ? 'Select Slot Patch' : 'Select Parking Frame'}</span>
                </button>
              </div>
            ) : (
              <div className="relative bg-neutral-950 flex items-center justify-center overflow-hidden">
                <div className="relative w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageDataUrl}
                    alt={imageFilename || 'Uploaded parking frame'}
                    className={`w-full h-auto block select-none ${
                      workspaceMode === 'single-patch' ? 'max-h-[460px] object-contain mx-auto' : ''
                    }`}
                    draggable={false}
                  />

                  {/* Interactive SVG Overlay */}
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${naturalSize.w} ${naturalSize.h}`}
                    preserveAspectRatio="xMidYMid meet"
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    className={`absolute inset-0 w-full h-full ${
                      isManualDrawActive ? 'cursor-crosshair' : 'cursor-default'
                    }`}
                  >
                    {/* Drawn Manual ROI Boxes (before or alongside inference) */}
                    {isManualDrawActive && slots.length === 0
                      ? manualBoxes.map((b) => (
                          <g key={b.id}>
                            <rect
                              x={b.x}
                              y={b.y}
                              width={b.w}
                              height={b.h}
                              fill="rgba(37, 99, 235, 0.16)"
                              stroke="#3B82F6"
                              strokeWidth={Math.max(2, naturalSize.w / 450)}
                              strokeDasharray="6 4"
                            />
                            <text
                              x={b.x + 6}
                              y={b.y + Math.max(16, naturalSize.w / 70)}
                              fill="#FFFFFF"
                              fontSize={Math.max(12, naturalSize.w / 85)}
                              fontWeight="700"
                              fontFamily="monospace"
                            >
                              {b.id}
                            </text>
                          </g>
                        ))
                      : null}

                    {/* Active Drag Draft Box */}
                    {draftBox ? (
                      <rect
                        x={Math.min(draftBox.startX, draftBox.curX)}
                        y={Math.min(draftBox.startY, draftBox.curY)}
                        width={Math.abs(draftBox.curX - draftBox.startX)}
                        height={Math.abs(draftBox.curY - draftBox.startY)}
                        fill="rgba(59, 130, 246, 0.2)"
                        stroke="#60A5FA"
                        strokeWidth={Math.max(2, naturalSize.w / 450)}
                        strokeDasharray="4 4"
                      />
                    ) : null}

                    {/* Predicted Slots Overlays */}
                    {showOverlays &&
                      workspaceMode === 'parking-frame' &&
                      filteredSlots.map((slot) => {
                        const isSelected = slot.id === selectedSlotId;
                        const isMismatch = slot.isCorrect === false;
                        const isVacant = slot.classVal === 0;
                        const strokeColor = isMismatch
                          ? '#F59E0B'
                          : isVacant
                            ? '#16A34A'
                            : '#DC2626';
                        const fillColor = isVacant
                          ? isSelected
                            ? 'rgba(22, 163, 74, 0.36)'
                            : 'rgba(22, 163, 74, 0.22)'
                          : isSelected
                            ? 'rgba(220, 38, 38, 0.36)'
                            : 'rgba(220, 38, 38, 0.22)';
                        const strokeW = isSelected
                          ? Math.max(3.5, naturalSize.w / 320)
                          : isMismatch
                            ? Math.max(3, naturalSize.w / 360)
                            : Math.max(2, naturalSize.w / 520);

                        const cx = slot.contour && slot.contour.length > 0
                          ? slot.contour.reduce((acc, p) => acc + p.x, 0) / slot.contour.length
                          : slot.x + slot.w / 2;
                        const cy = slot.contour && slot.contour.length > 0
                          ? slot.contour.reduce((acc, p) => acc + p.y, 0) / slot.contour.length
                          : slot.y + slot.h / 2;

                        return (
                          <g
                            key={slot.id}
                            data-slot-overlay="true"
                            data-slot-id={slot.id}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setSelectedSlotId(slot.id);
                            }}
                            className="cursor-pointer"
                          >
                            {slot.contour && slot.contour.length >= 3 ? (
                              <polygon
                                points={slot.contour.map((p) => `${p.x},${p.y}`).join(' ')}
                                fill={fillColor}
                                stroke={strokeColor}
                                strokeWidth={strokeW}
                                strokeDasharray={isMismatch ? '8 4' : undefined}
                              />
                            ) : (
                              <rect
                                x={slot.x}
                                y={slot.y}
                                width={slot.w}
                                height={slot.h}
                                fill={fillColor}
                                stroke={strokeColor}
                                strokeWidth={strokeW}
                                strokeDasharray={isMismatch ? '8 4' : undefined}
                              />
                            )}
                            <text
                              x={cx}
                              y={cy}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#FFFFFF"
                              stroke="rgba(0,0,0,0.75)"
                              strokeWidth={Math.max(2, naturalSize.w / 450)}
                              paintOrder="stroke"
                              fontSize={Math.max(11, naturalSize.w / 95)}
                              fontWeight="700"
                              fontFamily="monospace"
                            >
                              {!slot.contour || slot.contour.length < 3 ? (
                                <>
                                  <tspan x={cx} dy="-0.55em">
                                    {slot.id}
                                  </tspan>
                                  <tspan x={cx} dy="1.2em" fontSize={Math.max(10, naturalSize.w / 110)}>
                                    {slot.conf}
                                  </tspan>
                                </>
                              ) : isMismatch ? (
                                `! ${slot.id}`
                              ) : (
                                slot.id
                              )}
                            </text>
                          </g>
                        );
                      })}
                  </svg>
                </div>

                {isAnalyzing ? (
                  <div className="absolute inset-0 bg-neutral-950/60 backdrop-blur-[1px] flex items-center justify-center">
                    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl px-5 py-3 flex items-center gap-3 shadow-lg">
                      <Play className="w-4 h-4 text-light-primary animate-pulse" aria-hidden="true" />
                      <span className="text-[13px] font-medium text-light-on-surface">
                        Extracting 796 PCD features &amp; running RBF SVM...
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Canvas Footer Legend */}
            <div className="px-4 py-2.5 bg-light-surface-container-low border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2 text-[12px] text-light-on-surface-variant">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slot-vacant" />
                  Vacant (0)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slot-occupied" />
                  Occupied (1)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm border-2 border-dashed border-amber-500" />
                  GT Mismatch
                </span>
              </div>
              <span className="font-mono text-[11px]">{engineLabel}</span>
            </div>
          </section>

          {/* Right: PCD Pipeline Inspector & Slot List */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <section
              aria-label="PCD Pipeline Inspector"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
                <div>
                  <h2 className="font-headline text-[15px] font-semibold text-light-on-surface">
                    PCD Pipeline Inspector
                  </h2>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Click any slot to inspect 4 stages &amp; global features
                  </p>
                </div>
                {selectedSlot ? (
                  <span className="font-mono text-[12px] font-semibold px-2 py-0.5 rounded bg-light-surface-container border border-light-outline-variant">
                    {selectedSlot.id}
                  </span>
                ) : null}
              </div>

              {selectedSlot ? (
                <>
                  {/* Prediction + Ground Truth Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-light-surface-container-low rounded-lg p-3 border border-light-outline-variant">
                    <div>
                      <p className="text-[11px] text-light-on-surface-variant">SVM Prediction</p>
                      <p
                        className={`font-headline text-[16px] font-semibold ${
                          selectedSlot.classVal === 0 ? 'text-slot-vacant' : 'text-slot-occupied'
                        }`}
                      >
                        {selectedSlot.label}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-light-on-surface-variant">Confidence</p>
                      <p className="font-mono text-[15px] font-semibold text-light-on-surface tabular-nums">
                        {selectedSlot.conf}
                      </p>
                    </div>
                    {selectedSlot.groundTruth !== null && selectedSlot.groundTruth !== undefined ? (
                      <div className="w-full pt-2 mt-1 border-t border-light-outline-variant flex items-center justify-between text-[12px]">
                        <span className="text-light-on-surface-variant">
                          XML Ground Truth:{' '}
                          <strong className="text-light-on-surface">
                            {selectedSlot.groundTruth === 0 ? 'Vacant (0)' : 'Occupied (1)'}
                          </strong>
                        </span>
                        {selectedSlot.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-slot-vacant font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Match
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Mismatch
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* 4 Visual Stages */}
                  {selectedSlot.inspection ? (
                    <>
                      <div>
                        <p className="text-[12px] font-semibold text-light-on-surface mb-2">
                          Intermediate PCD Stages (64×128)
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          {[
                            { label: '1. Original Crop', src: selectedSlot.inspection.stages.original },
                            { label: '2. Grayscale + CLAHE', src: selectedSlot.inspection.stages.clahe },
                            { label: '3. Canny Edge', src: selectedSlot.inspection.stages.canny },
                            { label: '4. Otsu + Morph Close', src: selectedSlot.inspection.stages.morph },
                          ].map((stage) => (
                            <figure
                              key={stage.label}
                              className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-2 flex flex-col items-center gap-1.5"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={stage.src}
                                alt={stage.label}
                                className="w-16 h-32 object-contain rounded bg-neutral-900"
                              />
                              <figcaption className="text-[11px] font-medium text-light-on-surface-variant text-center">
                                {stage.label}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      </div>

                      {/* Global PCD Feature Metrics */}
                      <div>
                        <p className="text-[12px] font-semibold text-light-on-surface mb-2">
                          Global PCD Features
                        </p>
                        <dl className="grid grid-cols-2 gap-2 text-[12px]">
                          {[
                            { k: 'edge_density', v: selectedSlot.inspection.features.edgeDensity.toFixed(4) },
                            { k: 'morph_ratio', v: selectedSlot.inspection.features.morphRatio.toFixed(4) },
                            { k: 'corner_density', v: selectedSlot.inspection.features.cornerDensity.toFixed(4) },
                            { k: 'entropy_mean', v: selectedSlot.inspection.features.entropyMean.toFixed(3) },
                            { k: 'sat_mean', v: selectedSlot.inspection.features.satMean.toFixed(2) },
                          ].map((feat) => (
                            <div
                              key={feat.k}
                              className="bg-light-surface-container-low border border-light-outline-variant rounded-lg px-2.5 py-2 flex items-center justify-between"
                            >
                              <dt className="font-mono text-[11px] text-light-on-surface-variant">{feat.k}</dt>
                              <dd className="font-mono text-[12px] font-semibold text-light-on-surface tabular-nums">
                                {feat.v}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </>
                  ) : null}
                </>
              ) : (
                <div className="py-10 text-center text-[13px] text-light-on-surface-variant">
                  Run SVM classification and click any slot to inspect its 64×128 PCD pipeline stages and extracted features.
                </div>
              )}
            </section>

            {/* Quick Slot List */}
            {slots.length > 1 ? (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col gap-2">
                <h3 className="font-headline text-[13px] font-semibold text-light-on-surface">
                  Classified Slots ({filteredSlots.length})
                </h3>
                <div className="max-h-56 overflow-y-auto flex flex-col gap-1 pr-1">
                  {filteredSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between text-[12px] transition-colors cursor-pointer ${
                        slot.id === selectedSlotId
                          ? 'bg-light-primary/10 border-light-primary'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="font-mono font-semibold text-light-on-surface">{slot.id}</span>
                      <span className="flex items-center gap-2">
                        {slot.isCorrect === false ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700">
                            Mismatch
                          </span>
                        ) : null}
                        <span
                          className={`font-medium ${
                            slot.classVal === 0 ? 'text-slot-vacant' : 'text-slot-occupied'
                          }`}
                        >
                          {slot.label}
                        </span>
                        <span className="font-mono text-light-on-surface-variant tabular-nums">
                          {slot.conf}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </aside>
        </div>
      </main>
    </div>
  );
}
