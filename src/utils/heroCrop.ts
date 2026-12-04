import type { HeroFaceBounds, HeroSlideFitMode } from '../types/school';

export const DEFAULT_FOCAL_X = 50;
export const DEFAULT_FOCAL_Y = 18;
export const DEFAULT_SLIDER_ASPECT = 1.58; // ~820x520 desktop hero slider window

export interface FaceDetectionResult {
  focalX: number;
  focalY: number;
  faceBounds: HeroFaceBounds | null;
  imageWidth: number;
  imageHeight: number;
  method: 'native' | 'mediapipe' | 'default';
}

interface RawBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface NativeFaceDetectorInstance {
  detect(image: HTMLImageElement): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

type NativeFaceDetectorCtor = new (options?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => NativeFaceDetectorInstance;

interface MediaPipeDetector {
  detect(image: HTMLImageElement): {
    detections?: Array<{
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
}

let cachedMediaPipePromise: Promise<MediaPipeDetector | null> | null = null;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function loadImageElement(source: File | string): Promise<{
  img: HTMLImageElement;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    let objectUrl: string | null = null;

    if (typeof source === 'string') {
      if (/^https?:\/\//i.test(source)) {
        img.crossOrigin = 'anonymous';
      }
      img.src = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      img.src = objectUrl;
    }

    const cleanup = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onload = () => resolve({ img, cleanup });
    img.onerror = () => {
      cleanup();
      reject(new Error('Could not decode image for face detection.'));
    };
  });
}

async function detectWithNativeApi(img: HTMLImageElement): Promise<RawBox[] | null> {
  if (typeof window === 'undefined' || !('FaceDetector' in window)) {
    return null;
  }
  try {
    const Ctor = (window as unknown as { FaceDetector: NativeFaceDetectorCtor }).FaceDetector;
    const detector = new Ctor({ fastMode: false, maxDetectedFaces: 24 });
    const faces = await detector.detect(img);
    return faces
      .map((f) => f.boundingBox)
      .filter((b) => b && b.width > 0 && b.height > 0)
      .map((b) => ({ x: b.x, y: b.y, width: b.width, height: b.height }));
  } catch {
    return null;
  }
}

async function getMediaPipeDetector(): Promise<MediaPipeDetector | null> {
  if (cachedMediaPipePromise) return cachedMediaPipePromise;

  cachedMediaPipePromise = (async () => {
    try {
      const visionUrl =
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
      const mod = (await Promise.race([
        import(/* @vite-ignore */ visionUrl),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error('MediaPipe script timeout')), 6000)
        ),
      ])) as {
        FilesetResolver?: {
          forVisionTasks: (wasmPath: string) => Promise<unknown>;
        };
        FaceDetector?: {
          createFromOptions: (
            vision: unknown,
            options: Record<string, unknown>
          ) => Promise<MediaPipeDetector>;
        };
      };

      if (!mod?.FilesetResolver || !mod?.FaceDetector) {
        return null;
      }

      const vision = await mod.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );

      const detector = await mod.FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.45,
      });

      return detector;
    } catch {
      return null;
    }
  })();

  return cachedMediaPipePromise;
}

async function detectWithMediaPipe(img: HTMLImageElement): Promise<RawBox[] | null> {
  try {
    const detector = await getMediaPipeDetector();
    if (!detector) return null;
    const result = detector.detect(img);
    const detections = result?.detections || [];
    return detections
      .map((d) => d.boundingBox)
      .filter(
        (b): b is { originX: number; originY: number; width: number; height: number } =>
          Boolean(b && b.width > 0 && b.height > 0)
      )
      .map((b) => ({ x: b.originX, y: b.originY, width: b.width, height: b.height }));
  } catch {
    return null;
  }
}

function summarizeFaces(
  boxes: RawBox[],
  imgW: number,
  imgH: number
): { focalX: number; focalY: number; faceBounds: HeroFaceBounds } {
  let minX = imgW;
  let minY = imgH;
  let maxX = 0;
  let maxY = 0;

  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }

  const left = clamp((minX / imgW) * 100, 0, 100);
  const top = clamp((minY / imgH) * 100, 0, 100);
  const right = clamp((maxX / imgW) * 100, 0, 100);
  const bottom = clamp((maxY / imgH) * 100, 0, 100);

  // Add 12% headroom padding above the highest detected head
  const groupHeight = Math.max(bottom - top, 8);
  const headPadding = Math.max(groupHeight * 0.12, 12 * 0.4);
  const paddedTop = clamp(top - headPadding, 0, 100);

  const focalX = round1(clamp((left + right) / 2, 0, 100));
  // Bias focalY toward the upper third of the padded face band so trimming comes from the bottom
  const focalY = round1(clamp(paddedTop + (bottom - paddedTop) * 0.36, 0, 100));

  return {
    focalX,
    focalY,
    faceBounds: {
      left: round1(left),
      top: round1(top),
      right: round1(right),
      bottom: round1(bottom),
      count: boxes.length,
    },
  };
}

/**
 * Automatically detect faces in the browser using native FaceDetector API first,
 * falling back to pinned-version MediaPipe Face Detection (CDN), and finally to
 * the top-biased default (50%, 18%) when no faces are found or detection is offline.
 */
export async function detectFacesAndFocalPoint(
  source: File | string
): Promise<FaceDetectionResult> {
  try {
    const { img, cleanup } = await loadImageElement(source);
    try {
      const imageWidth = img.naturalWidth || 1600;
      const imageHeight = img.naturalHeight || 900;

      const nativeBoxes = await detectWithNativeApi(img);
      if (nativeBoxes && nativeBoxes.length > 0) {
        return {
          ...summarizeFaces(nativeBoxes, imageWidth, imageHeight),
          imageWidth,
          imageHeight,
          method: 'native',
        };
      }

      const mpBoxes = await detectWithMediaPipe(img);
      if (mpBoxes && mpBoxes.length > 0) {
        return {
          ...summarizeFaces(mpBoxes, imageWidth, imageHeight),
          imageWidth,
          imageHeight,
          method: 'mediapipe',
        };
      }

      return {
        focalX: DEFAULT_FOCAL_X,
        focalY: DEFAULT_FOCAL_Y,
        faceBounds: null,
        imageWidth,
        imageHeight,
        method: 'default',
      };
    } finally {
      cleanup();
    }
  } catch {
    return {
      focalX: DEFAULT_FOCAL_X,
      focalY: DEFAULT_FOCAL_Y,
      faceBounds: null,
      imageWidth: 0,
      imageHeight: 0,
      method: 'default',
    };
  }
}

export interface ComputedSlideFraming {
  /** Final CSS object-position X (0–100%) */
  posX: number;
  /** Final CSS object-position Y (0–100%) */
  posY: number;
  /** True if the raw saved focalX/focalY crop cuts into detected faces (used for admin warning) */
  rawFaceCut: boolean;
  /** True if even after shifting, the face group is larger than the visible frame */
  faceStillCut: boolean;
  /** True if a detected face appears in the bottom 30% of the visible slider frame */
  faceInBottom30: boolean;
}

/**
 * Computes exact CSS object-position window for cover framing given image and container
 * dimensions, shifting the window if needed to keep all detected faces visible
 * (preferring top headroom, trimming from the bottom), and checks whether any face
 * occupies the bottom 30% caption zone.
 */
export function computeHeroSlideFraming(params: {
  naturalWidth?: number;
  naturalHeight?: number;
  containerAspect: number;
  focalX?: number;
  focalY?: number;
  fitMode?: HeroSlideFitMode;
  faceBounds?: HeroFaceBounds | null;
  autoShift?: boolean;
}): ComputedSlideFraming {
  const fitMode = params.fitMode === 'contain' ? 'contain' : 'cover';
  const baseX =
    typeof params.focalX === 'number' && Number.isFinite(params.focalX)
      ? clamp(params.focalX, 0, 100)
      : DEFAULT_FOCAL_X;
  const baseY =
    typeof params.focalY === 'number' && Number.isFinite(params.focalY)
      ? clamp(params.focalY, 0, 100)
      : DEFAULT_FOCAL_Y;
  const face = params.faceBounds || null;
  const imgW = params.naturalWidth || 0;
  const imgH = params.naturalHeight || 0;
  const boxAR = params.containerAspect > 0 ? params.containerAspect : DEFAULT_SLIDER_ASPECT;

  if (!face || imgW <= 0 || imgH <= 0) {
    return {
      posX: round1(baseX),
      posY: round1(baseY),
      rawFaceCut: false,
      faceStillCut: false,
      faceInBottom30: false,
    };
  }

  const imgAR = imgW / imgH;

  if (fitMode === 'contain') {
    // Entire image is visible inside box; map face bottom into container height %
    const renderedHFrac = imgAR > boxAR ? boxAR / imgAR : 1;
    const offsetTopPct = ((1 - renderedHFrac) / 2) * 100;
    const faceTopInFrame = offsetTopPct + face.top * renderedHFrac;
    const faceBottomInFrame = offsetTopPct + face.bottom * renderedHFrac;
    return {
      posX: round1(baseX),
      posY: round1(baseY),
      rawFaceCut: false,
      faceStillCut: false,
      faceInBottom30: faceBottomInFrame > 70 && faceTopInFrame < 100,
    };
  }

  // Cover mode visible window in image percentage coordinates (0–100)
  const headPad = Math.max((face.bottom - face.top) * 0.12, 3);
  const reqTop = clamp(face.top - headPad, 0, 100);
  const reqBottom = clamp(face.bottom + 1.5, 0, 100);
  const reqLeft = clamp(face.left - 2, 0, 100);
  const reqRight = clamp(face.right + 2, 0, 100);

  let posX = baseX;
  let posY = baseY;
  let visWPct = 100;
  let visHPct = 100;
  let winLeft = 0;
  let winTop = 0;
  let rawFaceCut = false;
  let faceStillCut = false;

  if (imgAR < boxAR) {
    // Vertical crop (taller photo inside wider hero slider)
    visHPct = clamp((imgAR / boxAR) * 100, 5, 100);
    const maxTop = 100 - visHPct;
    winTop = (baseY / 100) * maxTop;
    const winBottom = winTop + visHPct;

    rawFaceCut = reqTop < winTop - 0.8 || reqBottom > winBottom + 0.8;

    if (params.autoShift !== false && rawFaceCut) {
      if (reqBottom - reqTop <= visHPct) {
        if (reqTop < winTop) {
          winTop = reqTop;
        } else if (reqBottom > winBottom) {
          winTop = reqBottom - visHPct;
        }
        winTop = clamp(winTop, 0, maxTop);
        faceStillCut = false;
      } else {
        // Face band exceeds frame height: prioritize top (heads), trim from bottom
        winTop = clamp(reqTop, 0, maxTop);
        faceStillCut = true;
      }
      posY = maxTop > 0.01 ? clamp((winTop / maxTop) * 100, 0, 100) : baseY;
    } else {
      faceStillCut = rawFaceCut;
    }
  } else if (imgAR > boxAR) {
    // Horizontal crop (panoramic photo inside narrower frame, e.g., mobile)
    visWPct = clamp((boxAR / imgAR) * 100, 5, 100);
    const maxLeft = 100 - visWPct;
    winLeft = (baseX / 100) * maxLeft;
    const winRight = winLeft + visWPct;

    rawFaceCut = reqLeft < winLeft - 0.8 || reqRight > winRight + 0.8;

    if (params.autoShift !== false && rawFaceCut) {
      if (reqRight - reqLeft <= visWPct) {
        if (reqLeft < winLeft) {
          winLeft = reqLeft;
        } else if (reqRight > winRight) {
          winLeft = reqRight - visWPct;
        }
        winLeft = clamp(winLeft, 0, maxLeft);
        faceStillCut = false;
      } else {
        winLeft = clamp((reqLeft + reqRight) / 2 - visWPct / 2, 0, maxLeft);
        faceStillCut = true;
      }
      posX = maxLeft > 0.01 ? clamp((winLeft / maxLeft) * 100, 0, 100) : baseX;
    } else {
      faceStillCut = rawFaceCut;
    }
  }

  const faceTopInFrame = ((face.top - winTop) / visHPct) * 100;
  const faceBottomInFrame = ((face.bottom - winTop) / visHPct) * 100;
  const faceInBottom30 = faceBottomInFrame > 70 && faceTopInFrame < 100;

  return {
    posX: round1(posX),
    posY: round1(posY),
    rawFaceCut,
    faceStillCut,
    faceInBottom30,
  };
}
