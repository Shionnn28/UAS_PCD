import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface RawDetectedSlot {
  id?: string;
  status?: string;
  confidence?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      {
        error:
          'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run Auto-ROI detection on custom CCTV uploads.',
      },
      { status: 500 }
    );
  }

  let body: { imageBase64?: string; mimeType?: string; filename?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { imageBase64, mimeType, filename } = body;
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return NextResponse.json({ error: 'Missing imageBase64 payload.' }, { status: 400 });
  }

  const safeMimeType =
    typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

  const startMs = Date.now();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMimeType,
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
    const normalized = rawSlots
      .slice(0, 40)
      .map((s, idx) => {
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

    if (normalized.length === 0) {
      return NextResponse.json(
        {
          error:
            'No parking bays could be segmented in the uploaded image. Try a higher-angle parking lot CCTV frame.',
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      filename: filename || 'uploaded_cctv.jpg',
      latencyMs,
      slots: normalized,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Auto-ROI inference request failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
