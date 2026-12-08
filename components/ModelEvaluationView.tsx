'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Crosshair, Gauge, SlidersHorizontal, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { WorkbenchHeader } from './WorkbenchHeader';
import {
  CAMERA_BENCHMARKS,
  DEFAULT_CCTV_IMAGE,
  EDGE_CASE_PATCHES,
  THRESHOLD_CURVE,
} from '@/lib/parking-data';

type ErrorFilter = 'all' | 'false_positive' | 'false_negative';

export function ModelEvaluationView() {
  const [thresholdIdx, setThresholdIdx] = useState<number>(5); // default 0.75
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>('all');

  const point = THRESHOLD_CURVE[thresholdIdx] ?? THRESHOLD_CURVE[5];

  const metrics = useMemo(() => {
    const total = point.tp + point.fp + point.tn + point.fn;
    const accuracy = ((point.tp + point.tn) / total) * 100;
    const precision = (point.tp / (point.tp + point.fp)) * 100;
    const recall = (point.tp / (point.tp + point.fn)) * 100;
    const f1 = (2 * precision * recall) / (precision + recall);
    return {
      total,
      accuracy: accuracy.toFixed(1),
      precision: precision.toFixed(1),
      recall: recall.toFixed(1),
      f1: f1.toFixed(1),
      meanIoU: point.meanIoU.toFixed(3),
    };
  }, [point]);

  const filteredErrors = useMemo(() => {
    if (errorFilter === 'all') return EDGE_CASE_PATCHES;
    return EDGE_CASE_PATCHES.filter((p) => p.errorType === errorFilter);
  }, [errorFilter]);

  const handleExportReport = () => {
    const report = {
      model: 'pcd-klasifikasi-slot-parkir',
      exportedAt: new Date().toISOString(),
      operatingThreshold: point.threshold,
      metrics: {
        accuracyPct: Number(metrics.accuracy),
        precisionPct: Number(metrics.precision),
        recallPct: Number(metrics.recall),
        f1ScorePct: Number(metrics.f1),
        meanIoU: Number(metrics.meanIoU),
      },
      confusionMatrix: {
        truePositiveOccupied: point.tp,
        falsePositiveOccupied: point.fp,
        trueNegativeVacant: point.tn,
        falseNegativeVacant: point.fn,
      },
      cameraBenchmarks: CAMERA_BENCHMARKS,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `parksight-eval-thresh-${point.threshold.toFixed(2)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <WorkbenchHeader activeRoute="evaluation" onExportReport={handleExportReport} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 flex flex-col gap-6">
        {/* Top 4-Card Evaluation KPI Strip */}
        <section
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          aria-label="Validation summary metrics"
        >
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Binary Accuracy
              </span>
              <CheckCircle2 className="w-4 h-4 text-slot-vacant" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {metrics.accuracy}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              {point.tp + point.tn} / {metrics.total} patches correct
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Occupied Precision
              </span>
              <Crosshair className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {metrics.precision}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              False positives: {point.fp}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Occupied Recall
              </span>
              <Gauge className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {metrics.recall}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              False negatives: {point.fn} · F1 {metrics.f1}%
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Auto-ROI Mean IoU
              </span>
              <SlidersHorizontal className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {metrics.meanIoU}
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              42 ms/frame mean inference
            </p>
          </article>
        </section>

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Threshold Calibration + Confusion Matrix + Camera Benchmarks */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Threshold Calibration & 2x2 Confusion Matrix */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-5">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    Binary Threshold &amp; Confusion Matrix
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    Adjust confidence cutoff for Occupied (1) classification across 2,500 validation patches
                  </p>
                </div>
                <span className="font-mono text-[13px] font-bold px-3 py-1 rounded bg-light-surface-container text-light-primary border border-light-outline-variant tabular-nums">
                  τ = {point.threshold.toFixed(2)}
                </span>
              </header>

              {/* Slider + Presets */}
              <div className="flex flex-col gap-3 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="threshold-slider"
                    className="text-[12px] font-medium text-light-on-surface"
                  >
                    Occupied (1) Confidence Threshold
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: 'Recall Focus (0.55)', idx: 1 },
                      { label: 'Balanced (0.75)', idx: 5 },
                      { label: 'Strict (0.90)', idx: 8 },
                    ].map((preset) => (
                      <button
                        key={preset.idx}
                        type="button"
                        onClick={() => setThresholdIdx(preset.idx)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          thresholdIdx === preset.idx
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-on-surface'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  id="threshold-slider"
                  type="range"
                  min={0}
                  max={THRESHOLD_CURVE.length - 1}
                  step={1}
                  value={thresholdIdx}
                  onChange={(e) => setThresholdIdx(Number(e.target.value))}
                  className="w-full accent-light-primary cursor-pointer"
                />

                <div className="flex justify-between font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  <span>0.50</span>
                  <span>0.65</span>
                  <span>0.75 (Default)</span>
                  <span>0.85</span>
                  <span>0.95</span>
                </div>
              </div>

              {/* 2x2 Binary Confusion Matrix */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-[12px] text-light-on-surface-variant">
                      <th className="py-2 pr-3 font-medium">Ground Truth \ Predicted</th>
                      <th className="py-2 px-3 font-medium text-right">Pred Vacant (0)</th>
                      <th className="py-2 pl-3 font-medium text-right">Pred Occupied (1)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/60">
                    <tr>
                      <td className="py-3 pr-3 font-mono text-[12px] font-bold text-light-on-surface">
                        Actual Vacant (0)
                      </td>
                      <td className="py-2 px-2">
                        <div className="rounded-lg bg-slot-vacant-container text-on-slot-vacant-container px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {point.tn}
                          </div>
                          <div className="text-[11px]">True Negative</div>
                        </div>
                      </td>
                      <td className="py-2 pl-2">
                        <div className="rounded-lg bg-light-surface-container text-light-on-surface px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {point.fp}
                          </div>
                          <div className="text-[11px] text-light-on-surface-variant">
                            False Positive
                          </div>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-mono text-[12px] font-bold text-light-on-surface">
                        Actual Occupied (1)
                      </td>
                      <td className="py-2 px-2">
                        <div className="rounded-lg bg-light-surface-container text-light-on-surface px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {point.fn}
                          </div>
                          <div className="text-[11px] text-light-on-surface-variant">
                            False Negative
                          </div>
                        </div>
                      </td>
                      <td className="py-2 pl-2">
                        <div className="rounded-lg bg-slot-occupied-container text-on-slot-occupied-container px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {point.tp}
                          </div>
                          <div className="text-[11px]">True Positive</div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>

            {/* Per-Camera & Lighting Breakdown Table */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    Camera &amp; Lighting Condition Breakdown
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    Cross-camera validation accuracy and Auto-ROI IoU at τ = 0.75
                  </p>
                </div>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-light-primary hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open CAM-07</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </header>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-[12px] text-light-on-surface-variant">
                      <th className="py-2 pr-3 font-medium">Feed</th>
                      <th className="py-2 px-2 font-medium">Condition</th>
                      <th className="py-2 px-2 font-medium text-right">Patches</th>
                      <th className="py-2 px-2 font-medium text-right">Accuracy</th>
                      <th className="py-2 px-2 font-medium text-right">Mean IoU</th>
                      <th className="py-2 pl-2 font-medium text-right">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/60 text-[13px]">
                    {CAMERA_BENCHMARKS.map((row) => (
                      <tr
                        key={row.cameraId}
                        className="hover:bg-light-surface-container-low transition-colors"
                      >
                        <td className="py-3 pr-3 font-mono font-bold text-light-on-surface whitespace-nowrap">
                          {row.cameraId}
                        </td>
                        <td className="py-3 px-2 text-light-on-surface">
                          <div>{row.condition}</div>
                          <div className="text-[11px] text-light-on-surface-variant">
                            {row.angle}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface">
                          {row.patchesEvaluated}
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-light-primary">
                          {row.accuracy.toFixed(1)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface">
                          {row.meanIoU.toFixed(3)}
                        </td>
                        <td className="py-3 pl-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          {row.latencyMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </div>

          {/* Right Column (5 cols): Misclassified Edge-Case Inspector */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    Edge-Case Misclassification Log
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    Boundary patches flagged during validation
                  </p>
                </div>
                <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full bg-light-primary text-light-on-primary font-mono text-[11px] tabular-nums">
                  {filteredErrors.length}
                </span>
              </header>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter error types">
                {(
                  [
                    { id: 'all', label: 'All Errors' },
                    { id: 'false_positive', label: 'False Positives' },
                    { id: 'false_negative', label: 'False Negatives' },
                  ] as const
                ).map((chip) => {
                  const active = errorFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setErrorFilter(chip.id)}
                      className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* Error Cards */}
              <div className="flex flex-col gap-3">
                {filteredErrors.map((err) => {
                  const isFP = err.errorType === 'false_positive';
                  return (
                    <div
                      key={err.id}
                      className="p-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-16 h-12 rounded shrink-0 border border-light-outline-variant bg-no-repeat bg-light-surface-container"
                          style={{
                            backgroundImage: `url('${DEFAULT_CCTV_IMAGE}')`,
                            backgroundPosition: err.bgPos,
                            backgroundSize: err.bgSize,
                          }}
                          aria-hidden="true"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[13px] font-bold text-light-on-surface tabular-nums">
                              {err.cameraId} · SLOT {err.slotId}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                isFP
                                  ? 'bg-slot-occupied-container text-on-slot-occupied-container'
                                  : 'bg-slot-slight-container text-on-slot-slight-container'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              <span>{isFP ? 'False Positive' : 'False Negative'}</span>
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-light-on-surface-variant tabular-nums mt-0.5">
                            Truth: {err.groundTruth} ({err.groundTruth === 0 ? 'Vacant' : 'Occupied'}) · Pred:{' '}
                            {err.predicted} · Score: {err.occupiedScore.toFixed(2)} · IoU:{' '}
                            {err.iou.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <p className="text-[12px] leading-[17px] text-light-on-surface-variant">
                        {err.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            </article>
          </aside>
        </div>
      </main>
    </div>
  );
}
