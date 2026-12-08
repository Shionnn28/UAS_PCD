'use client';

import Link from 'next/link';
import { SquareParking, Image as ImageIcon, FileUp, Play, Download, ArrowLeft } from 'lucide-react';

interface WorkbenchHeaderProps {
  activeRoute: 'workbench' | 'evaluation';
  activeFilename?: string;
  isAnalyzing?: boolean;
  canRun?: boolean;
  onUploadClick?: () => void;
  onRunInference?: () => void;
  onExportReport?: () => void;
}

export function WorkbenchHeader({
  activeRoute,
  activeFilename,
  isAnalyzing = false,
  canRun = false,
  onUploadClick,
  onRunInference,
  onExportReport,
}: WorkbenchHeaderProps) {
  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-20">
      <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        {/* Brand Zone */}
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:bg-light-primary-container transition-colors"
            aria-label="ParkSight Lab Home"
          >
            <SquareParking className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface whitespace-nowrap">
                ParkSight Lab
              </h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant font-mono text-[11px] leading-[16px] tracking-[0.2px] whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-slot-vacant shrink-0" aria-hidden="true" />
                <span>Pure PCD · 796-dim SVM</span>
              </span>
            </div>
            <p className="font-body text-[12px] leading-[18px] text-light-on-surface-variant">
              Classical Digital Image Processing &amp; RBF SVM parking slot occupancy workbench
            </p>
          </div>
        </div>

        {/* Navigation Switcher */}
        <nav
          className="flex items-center gap-1 bg-light-surface-container p-1 rounded-lg shrink-0"
          aria-label="Primary navigation"
        >
          <Link
            href="/"
            className={`px-4 py-1.5 rounded text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 ${
              activeRoute === 'workbench'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Workbench
          </Link>
          <Link
            href="/model-evaluation"
            className={`px-4 py-1.5 rounded text-[12px] leading-[16px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 ${
              activeRoute === 'evaluation'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Model Evaluation
          </Link>
        </nav>

        {/* Action Controls Zone */}
        {activeRoute === 'workbench' ? (
          <div className="flex flex-wrap items-center gap-2">
            {activeFilename ? (
              <span
                title={activeFilename}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-mono text-[11px] leading-[16px] whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="max-w-[170px] truncate">{activeFilename}</span>
              </span>
            ) : null}

            <button
              type="button"
              onClick={onUploadClick}
              disabled={isAnalyzing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant text-[14px] leading-[20px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60 cursor-pointer"
            >
              <FileUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Upload Image</span>
            </button>

            <button
              type="button"
              onClick={onRunInference}
              disabled={isAnalyzing || !canRun}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-[14px] leading-[20px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-50 cursor-pointer"
            >
              <Play
                className={`w-4 h-4 shrink-0 ${isAnalyzing ? 'animate-pulse' : ''}`}
                aria-hidden="true"
              />
              <span>{isAnalyzing ? 'Running SVM...' : 'Run SVM'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-mono text-[11px] leading-[16px] whitespace-nowrap shrink-0 tabular-nums">
              <span>45,000 PKLot patches</span>
            </span>
            <button
              type="button"
              onClick={onExportReport}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant text-[14px] leading-[20px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Export Metrics JSON</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-[14px] leading-[20px] font-medium whitespace-nowrap shrink-0 transition-colors duration-120 hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Back to Workbench</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
