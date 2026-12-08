import { NextRequest, NextResponse } from 'next/server';

type InferenceMode = 'xml-rois' | 'manual-rois' | 'single-patch';

interface RoiBoxInput {
  id?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

function getValidatedBackendBaseUrl(): string {
  const raw = process.env.KAGGLE_MODEL_API_URL?.trim() || 'http://127.0.0.1:8000';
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
    .slice(0, 120)
    .map((b, idx) => {
      const x = Math.max(0, Math.round(Number(b.x) || 0));
      const y = Math.max(0, Math.round(Number(b.y) || 0));
      const w = Math.max(4, Math.round(Number(b.w) || 0));
      const h = Math.max(4, Math.round(Number(b.h) || 0));
      const cleanId = String(b.id || `R-${String(idx + 1).padStart(2, '0')}`)
        .toUpperCase()
        .slice(0, 24);
      return { id: cleanId, x, y, w, h };
    })
    .filter((b) => b.w >= 4 && b.h >= 4);
}

async function callSvmBackend(
  baseUrl: string,
  endpoint: '/predict-patch' | '/predict-slots' | '/predict-xml',
  payload: Record<string, unknown>
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.KAGGLE_MODEL_API_KEY?.trim();
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new Error(
      `Cannot reach the FastAPI SVM inference backend at ${baseUrl}. Make sure uvicorn is running with pcd_scaler.pkl and pcd_svm_model.pkl.`
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    detail?: string;
    error?: string;
    engine?: string;
    filename?: string;
    imageWidth?: number;
    imageHeight?: number;
    latencyMs?: number;
    featureDim?: number;
    summary?: Record<string, unknown>;
    slots?: unknown[];
  };

  if (!res.ok || !Array.isArray(data.slots)) {
    const errMsg = data.detail || data.error || `SVM backend returned HTTP ${res.status}.`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data;
}

export async function GET() {
  try {
    const baseUrl = getValidatedBackendBaseUrl();
    const res = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch {
    return NextResponse.json(
      {
        status: 'unreachable',
        modelLoaded: false,
        error: 'FastAPI SVM inference backend is unreachable.',
      },
      { status: 503 }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: {
    imageBase64?: string;
    filename?: string;
    mode?: InferenceMode;
    xmlContent?: string;
    roiBoxes?: RoiBoxInput[];
    coordSpace?: 'normalized' | 'pixels';
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { imageBase64, filename, mode, xmlContent, roiBoxes, coordSpace = 'pixels' } = body;
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return NextResponse.json({ error: 'Missing imageBase64 payload.' }, { status: 400 });
  }
  if (imageBase64.length > 10_000_000) {
    return NextResponse.json(
      { error: 'Image payload is too large. Please upload an image under 7 MB.' },
      { status: 413 }
    );
  }
  if (mode !== 'xml-rois' && mode !== 'manual-rois' && mode !== 'single-patch') {
    return NextResponse.json(
      { error: 'Invalid inference mode. Expected xml-rois, manual-rois, or single-patch.' },
      { status: 400 }
    );
  }

  const safeFilename =
    typeof filename === 'string' && filename.trim() ? filename.trim().slice(0, 140) : 'parking_frame.jpg';

  let backendBaseUrl: string;
  try {
    backendBaseUrl = getValidatedBackendBaseUrl();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid KAGGLE_MODEL_API_URL.' },
      { status: 500 }
    );
  }

  try {
    if (mode === 'single-patch') {
      const result = await callSvmBackend(backendBaseUrl, '/predict-patch', {
        imageBase64,
        filename: safeFilename,
      });
      return NextResponse.json({ ...result, mode });
    }

    if (mode === 'manual-rois') {
      const cleanBoxes = sanitizeRoiBoxes(roiBoxes);
      if (cleanBoxes.length === 0) {
        return NextResponse.json(
          { error: 'Draw at least one ROI box on the parking frame before running SVM classification.' },
          { status: 400 }
        );
      }
      const result = await callSvmBackend(backendBaseUrl, '/predict-slots', {
        imageBase64,
        filename: safeFilename,
        coordSpace,
        slots: cleanBoxes,
      });
      return NextResponse.json({ ...result, mode });
    }

    // mode === 'xml-rois'
    if (!xmlContent || typeof xmlContent !== 'string' || xmlContent.trim().length < 16) {
      return NextResponse.json(
        { error: 'Please upload a valid PKLot XML annotation file matching this parking frame.' },
        { status: 400 }
      );
    }

    const result = await callSvmBackend(backendBaseUrl, '/predict-xml', {
      imageBase64,
      xmlContent,
      filename: safeFilename,
    });
    return NextResponse.json({ ...result, mode });
  } catch (err) {
    const status =
      err instanceof Error && 'status' in err && typeof (err as { status?: number }).status === 'number'
        ? (err as { status: number }).status
        : 503;
    const message = err instanceof Error ? err.message : 'Parking slot inference request failed.';
    return NextResponse.json({ error: message }, { status });
  }
}
