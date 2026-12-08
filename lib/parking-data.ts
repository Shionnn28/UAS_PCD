export type SlotStatus = 'vacant' | 'occupied';

export interface ParkingSlot {
  id: string;
  status: SlotStatus;
  classVal: 0 | 1;
  label: string;
  confNum: number;
  conf: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bgPos?: string;
  bgSize?: string;
}

export const DEFAULT_CCTV_FILENAME = 'cam_07_daylight.jpg';

export const DEFAULT_CCTV_IMAGE = '/images/cam_07_daylight.jpg';

export const DEFAULT_LATENCY_MS = 42;

// Calibrated to the 1000 x 562.5 coordinate space of /images/cam_07_daylight.jpg
export const DEFAULT_SLOTS: ParkingSlot[] = [
  // Open bays (Vacant = 0)
  { id: 'A-03', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 99.4, conf: '99.4%', x: 392, y: 120, w: 78, h: 72 },
  { id: 'A-04', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 98.9, conf: '98.9%', x: 472, y: 120, w: 82, h: 72 },
  { id: 'A-07', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 99.1, conf: '99.1%', x: 724, y: 122, w: 80, h: 70 },
  { id: 'A-08', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 97.6, conf: '97.6%', x: 804, y: 124, w: 76, h: 68 },
  { id: 'B-02', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 99.5, conf: '99.5%', x: 184, y: 320, w: 122, h: 204 },
  { id: 'B-07', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 98.7, conf: '98.7%', x: 874, y: 318, w: 118, h: 192 },

  // Occupied bays (Occupied = 1)
  { id: 'A-01', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.4, conf: '98.4%', x: 230, y: 96, w: 82, h: 92 },
  { id: 'A-02', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 99.2, conf: '99.2%', x: 312, y: 94, w: 80, h: 94 },
  { id: 'A-05', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 97.9, conf: '97.9%', x: 556, y: 98, w: 82, h: 90 },
  { id: 'A-06', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.8, conf: '98.8%', x: 636, y: 94, w: 88, h: 96 },
  { id: 'B-01', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 99.3, conf: '99.3%', x: 56, y: 292, w: 148, h: 215 },
  { id: 'B-03', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 99.6, conf: '99.6%', x: 304, y: 296, w: 136, h: 215 },
  { id: 'B-04', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 99.1, conf: '99.1%', x: 454, y: 316, w: 132, h: 196 },
  { id: 'B-05', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.5, conf: '98.5%', x: 598, y: 318, w: 142, h: 196 },
  { id: 'B-06', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 97.8, conf: '97.8%', x: 726, y: 308, w: 158, h: 204 },
];

export interface PklotScenarioResult {
  id: 'ufpr04' | 'ufpr05' | 'puc' | 'cross-ufpr05' | 'cross-puc';
  label: string;
  shortLabel: string;
  splitType: 'Same-Lot' | 'Cross-Lot';
  trainSamples: number;
  testSamples: number;
  trainSplitDesc: string;
  testSplitDesc: string;
  daysSplit: string;
  accuracyPct: number;
  oerPct: number;
  precisionPct: number;
  recallPct: number;
  f1Pct: number;
  rocAuc: number;
  baselinePklotPct: number;
  baselineDeltaPct: number;
  knnAccuracyPct?: number;
  purePcdAccuracyPct?: number;
  featureLatencyMs: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  isExportedModel: boolean;
}

// Exact evaluation metrics from Kelompok 5 Kaggle Notebook (PKLot Segmented, Date-Group Split, SEED=42)
export const PKLOT_SCENARIOS: PklotScenarioResult[] = [
  {
    id: 'ufpr04',
    label: 'Same-Lot (UFPR04 -> UFPR04)',
    shortLabel: 'UFPR04 (Exported)',
    splitType: 'Same-Lot',
    trainSamples: 9861,
    testSamples: 5140,
    trainSplitDesc: '6,111 Empty / 3,750 Occupied',
    testSplitDesc: '2,353 Empty / 2,787 Occupied',
    daysSplit: '21 : 9 days',
    accuracyPct: 99.82,
    oerPct: 0.18,
    precisionPct: 99.93,
    recallPct: 99.75,
    f1Pct: 99.84,
    rocAuc: 1.0,
    baselinePklotPct: 99.55,
    baselineDeltaPct: 0.27,
    knnAccuracyPct: 98.17,
    purePcdAccuracyPct: 48.07,
    featureLatencyMs: 21.08,
    tp: 2780,
    fp: 2,
    tn: 2351,
    fn: 7,
    isExportedModel: true,
  },
  {
    id: 'ufpr05',
    label: 'Same-Lot (UFPR05 -> UFPR05)',
    shortLabel: 'UFPR05',
    splitType: 'Same-Lot',
    trainSamples: 9836,
    testSamples: 5164,
    trainSplitDesc: '5,080 Empty / 4,756 Occupied',
    testSplitDesc: '1,105 Empty / 4,059 Occupied',
    daysSplit: '23 : 10 days',
    accuracyPct: 99.61,
    oerPct: 0.39,
    precisionPct: 99.78,
    recallPct: 99.73,
    f1Pct: 99.75,
    rocAuc: 1.0,
    baselinePklotPct: 98.9,
    baselineDeltaPct: 0.71,
    knnAccuracyPct: 99.15,
    purePcdAccuracyPct: 80.27,
    featureLatencyMs: 21.81,
    tp: 4048,
    fp: 9,
    tn: 1096,
    fn: 11,
    isExportedModel: false,
  },
  {
    id: 'puc',
    label: 'Same-Lot (PUC -> PUC)',
    shortLabel: 'PUC',
    splitType: 'Same-Lot',
    trainSamples: 9626,
    testSamples: 5373,
    trainSplitDesc: '4,816 Empty / 4,810 Occupied',
    testSplitDesc: '3,316 Empty / 2,057 Occupied',
    daysSplit: '26 : 12 days',
    accuracyPct: 99.93,
    oerPct: 0.07,
    precisionPct: 99.85,
    recallPct: 99.95,
    f1Pct: 99.9,
    rocAuc: 1.0,
    baselinePklotPct: 99.58,
    baselineDeltaPct: 0.35,
    knnAccuracyPct: 99.76,
    purePcdAccuracyPct: 51.61,
    featureLatencyMs: 24.53,
    tp: 2056,
    fp: 3,
    tn: 3313,
    fn: 1,
    isExportedModel: false,
  },
  {
    id: 'cross-ufpr05',
    label: 'Cross-Lot (UFPR04 -> UFPR05)',
    shortLabel: 'UFPR04 -> UFPR05',
    splitType: 'Cross-Lot',
    trainSamples: 9861,
    testSamples: 15000,
    trainSplitDesc: 'UFPR04 Training Split (9,861)',
    testSplitDesc: '6,185 Empty / 8,815 Occupied',
    daysSplit: 'UFPR04 Train : 33 days',
    accuracyPct: 87.35,
    oerPct: 12.65,
    precisionPct: 83.78,
    recallPct: 97.31,
    f1Pct: 90.04,
    rocAuc: 0.97,
    baselinePklotPct: 84.92,
    baselineDeltaPct: 2.43,
    featureLatencyMs: 21.81,
    tp: 8578,
    fp: 1661,
    tn: 4524,
    fn: 237,
    isExportedModel: true,
  },
  {
    id: 'cross-puc',
    label: 'Cross-Lot (UFPR04 -> PUC)',
    shortLabel: 'UFPR04 -> PUC',
    splitType: 'Cross-Lot',
    trainSamples: 9861,
    testSamples: 14999,
    trainSplitDesc: 'UFPR04 Training Split (9,861)',
    testSplitDesc: '8,132 Empty / 6,867 Occupied',
    daysSplit: 'UFPR04 Train : 38 days',
    accuracyPct: 96.22,
    oerPct: 3.78,
    precisionPct: 93.15,
    recallPct: 99.02,
    f1Pct: 96.0,
    rocAuc: 1.0,
    baselinePklotPct: 84.25,
    baselineDeltaPct: 11.97,
    featureLatencyMs: 24.53,
    tp: 6800,
    fp: 500,
    tn: 7632,
    fn: 67,
    isExportedModel: true,
  },
];

export interface MethodAblationRow {
  scenario: string;
  purePcdPct: number;
  knnPct: number;
  svmRbfPct: number;
  baselinePklotPct: number;
  deltaVsBaselinePct: number;
}

export const METHOD_ABLATION_TABLE: MethodAblationRow[] = [
  {
    scenario: 'Same-Lot (UFPR04 -> UFPR04)',
    purePcdPct: 48.07,
    knnPct: 98.17,
    svmRbfPct: 99.82,
    baselinePklotPct: 99.55,
    deltaVsBaselinePct: 0.27,
  },
  {
    scenario: 'Same-Lot (UFPR05 -> UFPR05)',
    purePcdPct: 80.27,
    knnPct: 99.15,
    svmRbfPct: 99.61,
    baselinePklotPct: 98.9,
    deltaVsBaselinePct: 0.71,
  },
  {
    scenario: 'Same-Lot (PUC -> PUC)',
    purePcdPct: 51.61,
    knnPct: 99.76,
    svmRbfPct: 99.93,
    baselinePklotPct: 99.58,
    deltaVsBaselinePct: 0.35,
  },
];

export interface WeatherBenchmark {
  weather: 'Cloudy' | 'Rainy' | 'Sunny';
  samples: number;
  accuracyPct: number;
  errorsCount: number;
  note: string;
}

export const UFPR04_WEATHER_BENCHMARKS: WeatherBenchmark[] = [
  {
    weather: 'Cloudy',
    samples: 547,
    accuracyPct: 100.0,
    errorsCount: 0,
    note: 'Diffused overcast illumination · CLAHE normalized',
  },
  {
    weather: 'Rainy',
    samples: 652,
    accuracyPct: 100.0,
    errorsCount: 0,
    note: 'Wet asphalt & reflections · HSV + HOG resilient',
  },
  {
    weather: 'Sunny',
    samples: 3941,
    accuracyPct: 99.77,
    errorsCount: 9,
    note: 'Direct sunlight & cast tree/pole shadows (2 FP, 7 FN)',
  },
];

export interface FeaturePipelineStage {
  step: string;
  name: string;
  dims: string;
  detail: string;
}

export const PCD_FEATURE_PIPELINE: FeaturePipelineStage[] = [
  {
    step: '01',
    name: 'Pre-Processing & CLAHE',
    dims: '64 × 128 px',
    detail: 'INTER_AREA resize -> Median Blur (3×3) -> CLAHE (clip 2.0, 8×8) + Otsu Morph Close (5×5)',
  },
  {
    step: '02',
    name: 'Global PCD Statistics',
    dims: '8 dims',
    detail: 'Canny edge density, morph foreground ratio, Harris corner density, local entropy (disk 3), HSV S/V stats',
  },
  {
    step: '03',
    name: 'Shadow-Resilient HSV Histograms',
    dims: '32 dims',
    detail: 'Normalized 16-bin Hue histogram + 16-bin Saturation histogram',
  },
  {
    step: '04',
    name: 'HOG Shape & Gradients',
    dims: '756 dims',
    detail: '9 orientations, 16×16 px/cell, 2×2 cells/block, L2-Hys normalization on CLAHE grayscale',
  },
];

export const KAGGLE_CREDITS = {
  group: 'Kelompok 5 · Project Akhir PCD',
  authors: [
    'Luvian Daffa Syauki Prasetyo (2310511050)',
    'Hayqal Salman Azrian (2310511053)',
    'Samuel Anthony Nugroho (2310511058)',
  ],
  dataset: 'PKLot Segmented (UFPR04, UFPR05, PUC)',
  classifier: 'StandardScaler + SVC(kernel="rbf", C=10.0, gamma="scale", probability=True)',
  artifacts: ['pcd_scaler.pkl', 'pcd_svm_model.pkl'],
  totalFeatures: 796,
};
