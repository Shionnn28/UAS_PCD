import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

type InferenceMode = 'auto' | 'custom-rois' | 'single-patch';

interface RoiBoxInput {
  id?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

interface RawDetectedSlot {
  id?: string;
  status?: string;
  confidence?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

interface NormalizedSlot {
  id: string;
  status: 'vacant' | 'occupied';
  classVal: 0 | 1;
  label: string;
  confNum: number;
  conf: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function getValidatedKaggleBaseUrl(): string | null {
  const raw = process.env.KAGGLE_MODEL_API_URL?.trim();
  if (!raw) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('KAGGLE_MODEL_API_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('KAGGLE_MODEL_API_URL must use http or https.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    throw new Error('KAGGLE_MODEL_API_URL points to a disallowed metadata host.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

function sanitizeRoiBoxes(boxes: RoiBoxInput[] | undefined) {
  if (!Array.isArray(boxes)) return [];
  return boxes
    .slice(0, 60)
    .map((b, idx) => {
      const x = Math.max(0, Math.min(985, Math.round(Number(b.x) || 0)));
      const y = Math.max(0, Math.min(548, Math.round(Number(b.y) || 0)));
      const w = Math.max(8, Math.min(1000 - x, Math.round(Number(b.w) || 60)));
      const h = Math.max(8, Math.min(562.5 - y, Math.round(Number(b.h) || 60)));
      const cleanId = String(b.id || `R-${String(idx + 1).padStart(2, '0')}`)
        .toUpperCase()
        .slice(0, 12);
      return { id: cleanId, x, y, w, h };
    })
    .filter((b) => b.w >= 8 && b.h >= 8);
}

async function callKaggleBackend(
  baseUrl: string,
  endpoint: '/predict-patch' | '/predict-slots',
  payload: Record<string, unknown>
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.KAGGLE_MODEL_API_KEY?.trim();
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    detail?: string;
    error?: string;
    engine?: string;
    latencyMs?: number;
    featureDim?: number;
    slots?: NormalizedSlot[];
  };

  if (!res.ok || !Array.isArray(data.slots)) {
    throw new Error(
      data.detail || data.error || `Kaggle model server returned HTTP ${res.status}.`
    );
  }

  return data;
}

async function runGeminiAutoRoi(
  apiKey: string,
  imageBase64: string,
  mimeType: string
): Promise<{ slots: NormalizedSlot[]; latencyMs: number }> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const startMs = Date.now();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text:
            'Analyze this parking lot CCTV frame as an Auto-ROI segmentation and binary occupancy classifier. ' +
            'Detect each visible parking bay/slot in normalized SVG coordinates where the full image width is 1000 and height is 562.5. ' +
            'For each detected slot, provide: ' +
            'id (short label like A-01, A-02, B-01, B-02 ordered by row and left-to-right), ' +
            'status ("vacant" if empty space or "occupied" if a vehicle is parked in it), ' +
            'confidence (percentage from 75.0 to 99.8), ' +
            'and bounding box x (0..960), y (0..520), w (24..300), h (24..300). ' +
            'Keep boxes tightly aligned to each individual parking stall.',
        },
      ],
    },
    config: {
      systemInstruction:
        'You are pcd-klasifikasi-slot-parkir, a high-precision computer vision parking slot ROI detector. Return only accurate bounding boxes for visible parking stalls within the 1000x562.5 coordinate frame.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          slots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: 'Slot identifier such as A-01 or B-04' },
                status: {
                  type: Type.STRING,
                  description: 'Binary classification: vacant or occupied',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Classification confidence percentage (0-100)',
                },
                x: { type: Type.NUMBER, description: 'Left X coordinate in 0..1000 canvas' },
                y: { type: Type.NUMBER, description: 'Top Y coordinate in 0..562.5 canvas' },
                w: { type: Type.NUMBER, description: 'Bounding box width in 0..1000 canvas' },
                h: { type: Type.NUMBER, description: 'Bounding box height in 0..562.5 canvas' },
              },
              required: ['id', 'status', 'confidence', 'x', 'y', 'w', 'h'],
            },
          },
        },
        required: ['slots'],
      },
    },
  });

  const latencyMs = Math.max(24, Date.now() - startMs);
  const parsed = JSON.parse((response.text ?? '{"slots":[]}').trim()) as {
    slots?: RawDetectedSlot[];
  };

  const rawSlots = Array.isArray(parsed.slots) ? parsed.slots : [];
  const normalized: NormalizedSlot[] = rawSlots.slice(0, 40).map((s, idx) => {
    const isVacant = String(s.status ?? '').toLowerCase().includes('vacant');
    const classVal: 0 | 1 = isVacant ? 0 : 1;
    const status = isVacant ? ('vacant' as const) : ('occupied' as const);
    const confRaw = Number(s.confidence);
    const confNum = Number.isFinite(confRaw)
      ? Math.min(99.9, Math.max(50, Math.round(confRaw * 10) / 10))
      : 92.5;
    const x = Math.max(0, Math.min(960, Math.round(Number(s.x) || 40)));
    const y = Math.max(0, Math.min(520, Math.round(Number(s.y) || 40)));
    const w = Math.max(24, Math.min(1000 - x, Math.round(Number(s.w) || 80)));
    const h = Math.max(24, Math.min(562.5 - y, Math.round(Number(s.h) || 96)));

    return {
      id: (s.id || `S-${String(idx + 1).padStart(2, '0')}`).toUpperCase().slice(0, 8),
      status,
      classVal,
      label: isVacant ? 'Vacant (0)' : 'Occupied (1)',
      confNum,
      conf: `${confNum.toFixed(1)}%`,
      x,
      y,
      w,
      h,
    };
  });

  return { slots: normalized, latencyMs };
}

export async function POST(req: NextRequest) {
  let body: {
    imageBase64?: string;
    mimeType?: string;
    filename?: string;
    mode?: InferenceMode;
    roiBoxes?: RoiBoxInput[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { imageBase64, mimeType, filename, mode = 'auto', roiBoxes } = body;
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return NextResponse.json({ error: 'Missing imageBase64 payload.' }, { status: 400 });
  }
  if (imageBase64.length > 6_500_000) {
    return NextResponse.json(
      { error: 'Image payload is too large. Please upload an image under 4 MB.' },
      { status: 413 }
    );
  }

  const safeMimeType =
    typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
  const safeFilename = typeof filename === 'string' && filename ? filename.slice(0, 120) : 'uploaded_cctv.jpg';

  let kaggleBaseUrl: string | null = null;
  try {
    kaggleBaseUrl = getValidatedKaggleBaseUrl();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid KAGGLE_MODEL_API_URL.' },
      { status: 500 }
    );
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim() || null;

  try {
    // 1. Single cropped parking bay patch -> direct Kaggle SVM prediction
    if (mode === 'single-patch') {
      if (!kaggleBaseUrl) {
        return NextResponse.json(
          {
            error:
              'KAGGLE_MODEL_API_URL is not configured. Deploy the /backend FastAPI service with pcd_scaler.pkl + pcd_svm_model.pkl and set KAGGLE_MODEL_API_URL.',
          },
          { status: 500 }
        );
      }

      const result = await callKaggleBackend(kaggleBaseUrl, '/predict-patch', {
        imageBase64,
        filename: safeFilename,
      });
      return NextResponse.json({
        engine: 'Kaggle SVM (RBF · 796 PCD)',
        mode: 'single-patch',
        filename: safeFilename,
        latencyMs: result.latencyMs ?? 25,
        slots: result.slots,
      });
    }

    // 2. Manual / user-drawn ROI boxes -> direct Kaggle SVM batch prediction
    if (mode === 'custom-rois') {
      const cleanBoxes = sanitizeRoiBoxes(roiBoxes);
      if (cleanBoxes.length === 0) {
        return NextResponse.json(
          { error: 'Draw or load at least one ROI box on the parking lot before running Kaggle SVM.' },
          { status: 400 }
        );
      }
      if (!kaggleBaseUrl) {
        return NextResponse.json(
          {
            error:
              'KAGGLE_MODEL_API_URL is not configured. Deploy the /backend FastAPI service with pcd_scaler.pkl + pcd_svm_model.pkl and set KAGGLE_MODEL_API_URL.',
          },
          { status: 500 }
        );
      }

      const result = await callKaggleBackend(kaggleBaseUrl, '/predict-slots', {
        imageBase64,
        filename: safeFilename,
        slots: cleanBoxes,
      });
      return NextResponse.json({
        engine: 'Kaggle SVM (RBF · 796 PCD)',
        mode: 'custom-rois',
        filename: safeFilename,
        latencyMs: result.latencyMs ?? 45,
        slots: result.slots,
      });
    }

    // 3. Auto-ROI mode: Gemini segments bays; if Kaggle SVM is also connected, Kaggle classifies each bay
    if (geminiKey) {
      const geminiResult = await runGeminiAutoRoi(geminiKey, imageBase64, safeMimeType);
      if (geminiResult.slots.length === 0) {
        return NextResponse.json(
          {
            error:
              'No parking bays could be segmented in the uploaded image. Try a higher-angle parking lot frame or draw manual ROI boxes.',
          },
          { status: 422 }
        );
      }

      if (kaggleBaseUrl) {
        const roiForSvm = geminiResult.slots.map((s) => ({
          id: s.id,
          x: s.x,
          y: s.y,
          w: s.w,
          h: s.h,
        }));
        const svmResult = await callKaggleBackend(kaggleBaseUrl, '/predict-slots', {
          imageBase64,
          filename: safeFilename,
          slots: roiForSvm,
        });
        return NextResponse.json({
          engine: 'Gemini Auto-ROI + Kaggle SVM',
          mode: 'auto',
          filename: safeFilename,
          latencyMs: geminiResult.latencyMs + (svmResult.latencyMs ?? 0),
          slots: svmResult.slots,
        });
      }

      return NextResponse.json({
        engine: 'Gemini Vision Auto-ROI',
        mode: 'auto',
        filename: safeFilename,
        latencyMs: geminiResult.latencyMs,
        slots: geminiResult.slots,
      });
    }

    // No GEMINI_API_KEY available in Auto-ROI mode
    if (kaggleBaseUrl) {
      const cleanBoxes = sanitizeRoiBoxes(roiBoxes);
      if (cleanBoxes.length > 0) {
        const svmResult = await callKaggleBackend(kaggleBaseUrl, '/predict-slots', {
          imageBase64,
          filename: safeFilename,
          slots: cleanBoxes,
        });
        return NextResponse.json({
          engine: 'Kaggle SVM (RBF · 796 PCD)',
          mode: 'custom-rois',
          filename: safeFilename,
          latencyMs: svmResult.latencyMs ?? 45,
          slots: svmResult.slots,
        });
      }

      return NextResponse.json(
        {
          error:
            'KAGGLE_MODEL_API_URL is connected, but automatic bounding-box detection requires GEMINI_API_KEY. Switch to Manual ROI (draw boxes) or Single Patch to run your Kaggle SVM directly.',
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        error:
          'Neither GEMINI_API_KEY nor KAGGLE_MODEL_API_URL is configured. Add GEMINI_API_KEY for Gemini Auto-ROI, or set KAGGLE_MODEL_API_URL to connect your Kaggle SVM backend.',
      },
      { status: 500 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Parking slot inference request failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
