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

export const DEFAULT_CCTV_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrAjWB_HBef1CUA9UXozrA3nZ99wMNje0IChCgN54fX5KlSFQDM6WXtkvnEvRxtMs5eh9c_-cR6nIErDUBRsvXPLVQ4M-B9lEYH4iVr4LGnt8lMw8AhjUR49xEtZTIa9ajBTluRarsY9qUU7X1M8J9omZNzAxNtFLf5KepIsahXQ84i1uzdGo0L2lZ85yU7oFbHx6uyW_hKmpR-pYzKn0fZbFaGpyajsiIWcLq6nAs10-5w7B7VT0Ili3AANUc2DFQ';

export const DEFAULT_LATENCY_MS = 42;

export const DEFAULT_SLOTS: ParkingSlot[] = [
  { id: 'B-04', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 99.5, conf: '99.5%', x: 448, y: 280, w: 118, h: 146, bgPos: '50% 63%', bgSize: '650%' },
  { id: 'A-05', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 99.1, conf: '99.1%', x: 616, y: 110, w: 72, h: 86, bgPos: '65% 26%', bgSize: '850%' },
  { id: 'A-04', status: 'vacant', classVal: 0, label: 'Vacant (0)', confNum: 94.2, conf: '94.2%', x: 542, y: 110, w: 72, h: 86, bgPos: '57% 26%', bgSize: '850%' },
  { id: 'B-06', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 95.8, conf: '95.8%', x: 700, y: 280, w: 144, h: 146, bgPos: '78% 63%', bgSize: '580%' },
  { id: 'A-01', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 97.8, conf: '97.8%', x: 304, y: 110, w: 76, h: 86, bgPos: '34% 26%', bgSize: '850%' },
  { id: 'A-02', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 96.2, conf: '96.2%', x: 384, y: 110, w: 76, h: 86, bgPos: '42% 26%', bgSize: '850%' },
  { id: 'A-03', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.9, conf: '98.9%', x: 464, y: 110, w: 76, h: 86, bgPos: '50% 26%', bgSize: '850%' },
  { id: 'A-06', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 97.5, conf: '97.5%', x: 690, y: 110, w: 76, h: 86, bgPos: '73% 26%', bgSize: '850%' },
  { id: 'B-01', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 99.3, conf: '99.3%', x: 68, y: 280, w: 130, h: 146, bgPos: '13% 63%', bgSize: '600%' },
  { id: 'B-02', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.1, conf: '98.1%', x: 204, y: 280, w: 118, h: 146, bgPos: '26% 63%', bgSize: '650%' },
  { id: 'B-03', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 97.6, conf: '97.6%', x: 328, y: 280, w: 114, h: 146, bgPos: '38% 63%', bgSize: '650%' },
  { id: 'B-05', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 98.7, conf: '98.7%', x: 572, y: 280, w: 122, h: 146, bgPos: '63% 63%', bgSize: '650%' },
  { id: 'B-07', status: 'occupied', classVal: 1, label: 'Occupied (1)', confNum: 96.8, conf: '96.8%', x: 848, y: 280, w: 124, h: 146, bgPos: '91% 63%', bgSize: '650%' },
];

export interface ThresholdOperatingPoint {
  threshold: number;
  tp: number; // Predicted Occupied (1), Actual Occupied (1)
  fp: number; // Predicted Occupied (1), Actual Vacant (0)
  tn: number; // Predicted Vacant (0), Actual Vacant (0)
  fn: number; // Predicted Vacant (0), Actual Occupied (1)
  meanIoU: number;
}

// Validation split: 2,500 cropped ROI patches (1,340 Occupied, 1,160 Vacant)
export const THRESHOLD_CURVE: ThresholdOperatingPoint[] = [
  { threshold: 0.50, tp: 1326, fp: 88, tn: 1072, fn: 14, meanIoU: 0.902 },
  { threshold: 0.55, tp: 1321, fp: 72, tn: 1088, fn: 19, meanIoU: 0.905 },
  { threshold: 0.60, tp: 1315, fp: 59, tn: 1101, fn: 25, meanIoU: 0.908 },
  { threshold: 0.65, tp: 1308, fp: 48, tn: 1112, fn: 32, meanIoU: 0.910 },
  { threshold: 0.70, tp: 1299, fp: 39, tn: 1121, fn: 41, meanIoU: 0.912 },
  { threshold: 0.75, tp: 1292, fp: 31, tn: 1129, fn: 48, meanIoU: 0.914 },
  { threshold: 0.80, tp: 1281, fp: 24, tn: 1136, fn: 59, meanIoU: 0.914 },
  { threshold: 0.85, tp: 1265, fp: 18, tn: 1142, fn: 75, meanIoU: 0.913 },
  { threshold: 0.90, tp: 1242, fp: 12, tn: 1148, fn: 98, meanIoU: 0.911 },
  { threshold: 0.95, tp: 1198, fp: 7,  tn: 1153, fn: 142, meanIoU: 0.907 },
];

export interface CameraBenchmark {
  cameraId: string;
  condition: string;
  angle: string;
  patchesEvaluated: number;
  accuracy: number;
  precision: number;
  recall: number;
  meanIoU: number;
  latencyMs: number;
}

export const CAMERA_BENCHMARKS: CameraBenchmark[] = [
  {
    cameraId: 'CAM-07',
    condition: 'Daylight · Clear Asphalt',
    angle: 'High-angle 42°',
    patchesEvaluated: 780,
    accuracy: 98.2,
    precision: 98.6,
    recall: 98.0,
    meanIoU: 0.938,
    latencyMs: 42,
  },
  {
    cameraId: 'CAM-03',
    condition: 'Overcast · Diffused Sky',
    angle: 'High-angle 38°',
    patchesEvaluated: 640,
    accuracy: 97.1,
    precision: 97.6,
    recall: 96.8,
    meanIoU: 0.921,
    latencyMs: 44,
  },
  {
    cameraId: 'CAM-12',
    condition: 'Dusk · Low-Light Streetlamps',
    angle: 'Elevated 35°',
    patchesEvaluated: 560,
    accuracy: 95.4,
    precision: 96.1,
    recall: 94.7,
    meanIoU: 0.896,
    latencyMs: 47,
  },
  {
    cameraId: 'CAM-01',
    condition: 'Rain · Specular Wet Surface',
    angle: 'High-angle 45°',
    patchesEvaluated: 520,
    accuracy: 94.8,
    precision: 95.8,
    recall: 93.9,
    meanIoU: 0.887,
    latencyMs: 49,
  },
];

export interface EdgeCasePatch {
  id: string;
  cameraId: string;
  slotId: string;
  errorType: 'false_positive' | 'false_negative';
  groundTruth: 0 | 1;
  predicted: 0 | 1;
  occupiedScore: number;
  iou: number;
  reason: string;
  bgPos: string;
  bgSize: string;
}

export const EDGE_CASE_PATCHES: EdgeCasePatch[] = [
  {
    id: 'ERR-104',
    cameraId: 'CAM-07',
    slotId: 'A-04',
    errorType: 'false_positive',
    groundTruth: 0,
    predicted: 1,
    occupiedScore: 0.78,
    iou: 0.89,
    reason: 'Adjacent SUV roof overhang & crisp afternoon cast shadow across bay boundary',
    bgPos: '57% 26%',
    bgSize: '850%',
  },
  {
    id: 'ERR-219',
    cameraId: 'CAM-12',
    slotId: 'B-06',
    errorType: 'false_negative',
    groundTruth: 1,
    predicted: 0,
    occupiedScore: 0.41,
    iou: 0.91,
    reason: 'Dark charcoal compact car under sodium streetlight glare matching wet asphalt luminance',
    bgPos: '78% 63%',
    bgSize: '580%',
  },
  {
    id: 'ERR-312',
    cameraId: 'CAM-01',
    slotId: 'A-05',
    errorType: 'false_positive',
    groundTruth: 0,
    predicted: 1,
    occupiedScore: 0.81,
    iou: 0.87,
    reason: 'Standing rainwater reflection mirroring adjacent white sedan bumper in empty slot',
    bgPos: '65% 26%',
    bgSize: '850%',
  },
  {
    id: 'ERR-408',
    cameraId: 'CAM-03',
    slotId: 'B-02',
    errorType: 'false_negative',
    groundTruth: 1,
    predicted: 0,
    occupiedScore: 0.46,
    iou: 0.90,
    reason: 'Motorcycle parked deep near rear curb line with low vertical pixel coverage (<14%)',
    bgPos: '26% 63%',
    bgSize: '650%',
  },
];
