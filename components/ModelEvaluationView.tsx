'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Crosshair,
  Gauge,
  Cpu,
  ArrowUpRight,
  CloudRain,
  Sun,
  Cloud,
  Layers,
} from 'lucide-react';
import { WorkbenchHeader } from './WorkbenchHeader';
import {
  KAGGLE_CREDITS,
  METHOD_ABLATION_TABLE,
  PCD_FEATURE_PIPELINE,
  PKLOT_SCENARIOS,
  UFPR04_WEATHER_BENCHMARKS,
} from '@/lib/parking-data';

export function ModelEvaluationView() {
  const [selectedId, setSelectedId] = useState<string>('ufpr04');

  const scenario =
    PKLOT_SCENARIOS.find((s) => s.id === selectedId) ?? PKLOT_SCENARIOS[0];

  const handleExportReport = () => {
    const report = {
      model: 'pcd-klasifikasi-slot-parkir',
      project: KAGGLE_CREDITS.group,
      authors: KAGGLE_CREDITS.authors,
      classifier: KAGGLE_CREDITS.classifier,
      featureDimensions: KAGGLE_CREDITS.totalFeatures,
      exportedAt: new Date().toISOString(),
      activeScenario: scenario,
      allScenarios: PKLOT_SCENARIOS,
      methodAblation: METHOD_ABLATION_TABLE,
      weatherRobustnessUFPR04: UFPR04_WEATHER_BENCHMARKS,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `parksight-pklot-${scenario.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const correctTotal = scenario.tp + scenario.tn;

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
                SVM (RBF) Accuracy
              </span>
              <CheckCircle2 className="w-4 h-4 text-slot-vacant" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {scenario.accuracyPct.toFixed(2)}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              {correctTotal.toLocaleString()} / {scenario.testSamples.toLocaleString()} patches · OER{' '}
              {scenario.oerPct.toFixed(2)}%
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                Occupied Precision / Recall
              </span>
              <Crosshair className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {scenario.precisionPct.toFixed(2)}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              Recall {scenario.recallPct.toFixed(2)}% · F1 {scenario.f1Pct.toFixed(2)}%
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                vs PKLot Baseline (2015)
              </span>
              <Gauge className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-slot-vacant tabular-nums">
              +{scenario.baselineDeltaPct.toFixed(2)}%
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              Baseline {scenario.baselinePklotPct.toFixed(2)}% · AUC {scenario.rocAuc.toFixed(2)}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] leading-[16px] font-medium text-light-on-surface-variant">
                796-Dim Feature Speed
              </span>
              <Cpu className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-[24px] leading-[30px] font-semibold text-light-on-surface tabular-nums">
              {scenario.featureLatencyMs.toFixed(2)} ms
            </p>
            <p className="text-[12px] leading-[18px] text-light-on-surface-variant tabular-nums">
              Per 64×128 ROI patch · StandardScaler
            </p>
          </article>
        </section>

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Scenario Switcher + Confusion Matrix + Method & Baseline Comparison */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* PKLot Scenario Selector & 2x2 Confusion Matrix */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-5">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    PKLot Experiment Matrix (GroupShuffleSplit by Date)
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    {scenario.label} · {scenario.daysSplit}
                  </p>
                </div>
                {scenario.isExportedModel && (
                  <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded bg-slot-vacant-container text-on-slot-vacant-container whitespace-nowrap">
                    pcd_svm_model.pkl
                  </span>
                )}
              </header>

              {/* Scenario Chips */}
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Select PKLot evaluation scenario"
              >
                {PKLOT_SCENARIOS.map((item) => {
                  const active = item.id === scenario.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedId(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Split Metadata Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-3.5 text-[12px]">
                <div>
                  <span className="text-light-on-surface-variant block">Training Split</span>
                  <span className="font-mono font-bold text-light-on-surface tabular-nums">
                    {scenario.trainSamples.toLocaleString()} patches
                  </span>
                  <span className="block text-[11px] text-light-on-surface-variant">
                    {scenario.trainSplitDesc}
                  </span>
                </div>
                <div>
                  <span className="text-light-on-surface-variant block">Testing Split</span>
                  <span className="font-mono font-bold text-light-on-surface tabular-nums">
                    {scenario.testSamples.toLocaleString()} patches
                  </span>
                  <span className="block text-[11px] text-light-on-surface-variant">
                    {scenario.testSplitDesc}
                  </span>
                </div>
              </div>

              {/* 2x2 Binary Confusion Matrix */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-[12px] text-light-on-surface-variant">
                      <th className="py-2 pr-3 font-medium">Ground Truth \ Predicted</th>
                      <th className="py-2 px-3 font-medium text-right">Pred Empty (0)</th>
                      <th className="py-2 pl-3 font-medium text-right">Pred Occupied (1)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/60">
                    <tr>
                      <td className="py-3 pr-3 font-mono text-[12px] font-bold text-light-on-surface">
                        Actual Empty (0)
                      </td>
                      <td className="py-2 px-2">
                        <div className="rounded-lg bg-slot-vacant-container text-on-slot-vacant-container px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {scenario.tn.toLocaleString()}
                          </div>
                          <div className="text-[11px]">True Negative</div>
                        </div>
                      </td>
                      <td className="py-2 pl-2">
                        <div className="rounded-lg bg-light-surface-container text-light-on-surface px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {scenario.fp.toLocaleString()}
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
                            {scenario.fn.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-light-on-surface-variant">
                            False Negative
                          </div>
                        </div>
                      </td>
                      <td className="py-2 pl-2">
                        <div className="rounded-lg bg-slot-occupied-container text-on-slot-occupied-container px-3 py-2.5 text-right">
                          <div className="font-mono text-[16px] font-bold tabular-nums">
                            {scenario.tp.toLocaleString()}
                          </div>
                          <div className="text-[11px]">True Positive</div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>

            {/* Method Ablation & PKLot Paper Baseline Comparison */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    Method Comparison &amp; PKLot Baseline (Almeida et al., 2015)
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    Pure PCD thresholding vs KNN (k=5) vs SVM (RBF, C=10) on identical date-grouped splits
                  </p>
                </div>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-light-primary hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open Workbench</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </header>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-[12px] text-light-on-surface-variant">
                      <th className="py-2 pr-3 font-medium">Scenario</th>
                      <th className="py-2 px-2 font-medium text-right">Pure PCD</th>
                      <th className="py-2 px-2 font-medium text-right">KNN (k=5)</th>
                      <th className="py-2 px-2 font-medium text-right">SVM (RBF)</th>
                      <th className="py-2 px-2 font-medium text-right">PKLot Ref</th>
                      <th className="py-2 pl-2 font-medium text-right">Gain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/60 text-[13px]">
                    {METHOD_ABLATION_TABLE.map((row) => (
                      <tr
                        key={row.scenario}
                        className="hover:bg-light-surface-container-low transition-colors"
                      >
                        <td className="py-3 pr-3 font-medium text-light-on-surface">
                          {row.scenario}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          {row.purePcdPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface">
                          {row.knnPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-light-primary">
                          {row.svmRbfPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          {row.baselinePklotPct.toFixed(2)}%
                        </td>
                        <td className="py-3 pl-2 text-right font-mono font-bold tabular-nums text-slot-vacant">
                          +{row.deltaVsBaselinePct.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                    {PKLOT_SCENARIOS.filter((s) => s.splitType === 'Cross-Lot').map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-light-surface-container-low transition-colors"
                      >
                        <td className="py-3 pr-3 font-medium text-light-on-surface">
                          {row.label}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          —
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          —
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-light-primary">
                          {row.accuracyPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-light-on-surface-variant">
                          {row.baselinePklotPct.toFixed(2)}%
                        </td>
                        <td className="py-3 pl-2 text-right font-mono font-bold tabular-nums text-slot-vacant">
                          +{row.baselineDeltaPct.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </div>

          {/* Right Column (5 cols): Weather Robustness + 796-Dim Feature Pipeline + Model Artifact Info */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            {/* Weather Robustness Card */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    Weather Robustness (UFPR04 Test Split)
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    5,140 unseen patches evaluated across Cloudy, Rainy, and Sunny days
                  </p>
                </div>
              </header>

              <div className="flex flex-col gap-3">
                {UFPR04_WEATHER_BENCHMARKS.map((w) => {
                  const Icon =
                    w.weather === 'Cloudy' ? Cloud : w.weather === 'Rainy' ? CloudRain : Sun;
                  return (
                    <div
                      key={w.weather}
                      className="p-3.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center shrink-0 text-light-primary">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[13px] text-light-on-surface">
                              {w.weather}
                            </span>
                            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                              n = {w.samples.toLocaleString()}
                            </span>
                          </div>
                          <p className="text-[12px] leading-[17px] text-light-on-surface-variant">
                            {w.note}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[15px] font-bold text-slot-vacant tabular-nums shrink-0">
                        {w.accuracyPct.toFixed(2)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* 796-Dim Feature Pipeline Card */}
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] leading-[22px] font-semibold text-light-on-surface">
                    796-Dim PCD Feature Extraction Pipeline
                  </h2>
                  <p className="text-[12px] leading-[18px] text-light-on-surface-variant">
                    Exact Kaggle preprocessing + feature vector used by FastAPI inference
                  </p>
                </div>
                <Layers className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
              </header>

              <div className="flex flex-col gap-2.5">
                {PCD_FEATURE_PIPELINE.map((stage) => (
                  <div
                    key={stage.step}
                    className="p-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-bold text-light-on-surface">
                        {stage.step} · {stage.name}
                      </span>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-surface-container text-light-primary font-medium tabular-nums shrink-0">
                        {stage.dims}
                      </span>
                    </div>
                    <p className="text-[12px] leading-[17px] text-light-on-surface-variant">
                      {stage.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-light-outline-variant text-[11px] text-light-on-surface-variant flex flex-col gap-1">
                <div className="font-medium text-light-on-surface">{KAGGLE_CREDITS.group}</div>
                <div>{KAGGLE_CREDITS.authors.join(' · ')}</div>
                <div className="font-mono text-[11px] text-light-primary">
                  Artifacts: {KAGGLE_CREDITS.artifacts.join(' + ')}
                </div>
              </div>
            </article>
          </aside>
        </div>
      </main>
    </div>
  );
}
