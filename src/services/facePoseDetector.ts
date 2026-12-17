import type { FaceAngle } from '@/state/types';

export type ScanViolationCode =
  | 'NONE'
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'IDENTITY_MISMATCH'
  | 'POOR_LIGHTING'
  | 'OVEREXPOSED'
  | 'BLUR_DETECTED'
  | 'OFF_CENTER'
  | 'WRONG_ANGLE';

export interface PoseDetectionResult {
  faceCount: number;
  faceDetected: boolean;
  isProperFace: boolean;
  detectedAngle: FaceAngle | 'none';
  isCentered: boolean;
  isAligned: boolean;
  canCapture: boolean;
  violation: ScanViolationCode;
  popupAlert: string | null;
  yawOffset: number; // -1 (left) to +1 (right)
  guidanceText: string;
  directionIcon:
    | 'arrow_back'
    | 'arrow_forward'
    | 'center_focus_strong'
    | 'check_circle'
    | 'warning'
    | 'group_off'
    | 'wb_sunny';
  confidence: number;
  brightnessScore: number;
  sharpnessScore: number;
  identitySimilarity: number | null;
  liveSignature: number[] | null;
}

interface NativeDetectedFace {
  boundingBox: DOMRectReadOnly;
  landmarks?: Array<{ type: string; locations: Array<{ x: number; y: number }> }>;
}

interface NativeFaceDetector {
  detect(image: CanvasImageSource): Promise<NativeDetectedFace[]>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: {
      fastMode?: boolean;
      maxDetectedFaces?: number;
    }) => NativeFaceDetector;
  }
}

let cachedNativeDetector: NativeFaceDetector | null | undefined;

function getNativeDetector(): NativeFaceDetector | null {
  if (cachedNativeDetector !== undefined) return cachedNativeDetector;
  if (typeof window !== 'undefined' && window.FaceDetector) {
    try {
      cachedNativeDetector = new window.FaceDetector({
        fastMode: true,
        maxDetectedFaces: 5,
      });
      return cachedNativeDetector;
    } catch {
      cachedNativeDetector = null;
      return null;
    }
  }
  cachedNativeDetector = null;
  return null;
}

export function computeFaceSignature(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  box?: { x: number; y: number; width: number; height: number }
): number[] {
  const rx = box ? Math.max(0, Math.floor(box.x)) : Math.floor(w * 0.25);
  const ry = box ? Math.max(0, Math.floor(box.y)) : Math.floor(h * 0.2);
  const rw = box ? Math.max(16, Math.min(w - rx, Math.floor(box.width))) : Math.floor(w * 0.5);
  const rh = box ? Math.max(16, Math.min(h - ry, Math.floor(box.height))) : Math.floor(h * 0.6);

  const img = ctx.getImageData(rx, ry, rw, rh).data;
  const grid = new Array<number>(16).fill(0);
  const counts = new Array<number>(16).fill(0);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  for (let y = 0; y < rh; y += 2) {
    const gy = Math.min(3, Math.floor((y / rh) * 4));
    for (let x = 0; x < rw; x += 2) {
      const gx = Math.min(3, Math.floor((x / rw) * 4));
      const idx = (y * rw + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const cell = gy * 4 + gx;
      grid[cell] += luma;
      counts[cell]++;
      rSum += r;
      gSum += g;
      bSum += b;
    }
  }

  const vec: number[] = grid.map((sum, i) => (counts[i] > 0 ? sum / counts[i] / 255 : 0));
  const rgbTotal = Math.max(1, rSum + gSum + bSum);
  vec.push(rSum / rgbTotal, gSum / rgbTotal, bSum / rgbTotal);

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(4)));
}

export function compareFaceSignatures(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 100;
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(100, Math.round(dot * 100)));
}

function buildPoseDecision(params: {
  targetAngle: FaceAngle;
  faceCount: number;
  detectedAngle: FaceAngle | 'none';
  isCentered: boolean;
  centerShiftX: number;
  brightnessScore: number;
  sharpnessScore: number;
  identitySimilarity: number | null;
}): Pick<
  PoseDetectionResult,
  | 'isAligned'
  | 'isProperFace'
  | 'canCapture'
  | 'violation'
  | 'popupAlert'
  | 'guidanceText'
  | 'directionIcon'
> {
  const {
    targetAngle,
    faceCount,
    detectedAngle,
    isCentered,
    centerShiftX,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
  } = params;

  if (faceCount > 1) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'MULTIPLE_FACES',
      popupAlert: `Multiple faces detected (${faceCount}) — Only 1 student allowed in frame`,
      guidanceText: 'Ask others to step out of the camera frame',
      directionIcon: 'group_off',
    };
  }

  if (faceCount === 0 || detectedAngle === 'none') {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'NO_FACE',
      popupAlert: null,
      guidanceText: 'No face detected · Position your face inside the oval',
      directionIcon: 'center_focus_strong',
    };
  }

  if (identitySimilarity !== null && identitySimilarity < 72) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'IDENTITY_MISMATCH',
      popupAlert: `Identity mismatch (${identitySimilarity}%) — Same student must complete all 3 angles`,
      guidanceText: 'Different person detected · Keep the same student in frame',
      directionIcon: 'warning',
    };
  }

  if (brightnessScore < 32) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'POOR_LIGHTING',
      popupAlert: 'Lighting too dark — Face needs clearer illumination',
      guidanceText: 'Move to a brighter area or face classroom light',
      directionIcon: 'wb_sunny',
    };
  }

  if (brightnessScore > 93) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'OVEREXPOSED',
      popupAlert: 'Too much glare — Reduce direct backlight',
      guidanceText: 'Adjust angle away from bright window or lamp',
      directionIcon: 'wb_sunny',
    };
  }

  if (sharpnessScore < 18) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'BLUR_DETECTED',
      popupAlert: 'Image blur detected — Hold camera steady',
      guidanceText: 'Hold still for clear facial feature extraction',
      directionIcon: 'warning',
    };
  }

  if (!isCentered) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'OFF_CENTER',
      popupAlert: null,
      guidanceText:
        centerShiftX < -0.16
          ? 'Move slightly right to center your face'
          : 'Move slightly left to center your face',
      directionIcon: centerShiftX < -0.16 ? 'arrow_forward' : 'arrow_back',
    };
  }

  if (detectedAngle === targetAngle) {
    const label =
      targetAngle === 'front'
        ? 'Front Pose'
        : targetAngle === 'left'
        ? 'Left Profile'
        : 'Right Profile';
    return {
      isAligned: true,
      isProperFace: true,
      canCapture: true,
      violation: 'NONE',
      popupAlert: null,
      guidanceText: `Hold position · ${label} aligned`,
      directionIcon: 'check_circle',
    };
  }

  if (targetAngle === 'front') {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'WRONG_ANGLE',
      popupAlert: null,
      guidanceText:
        detectedAngle === 'left'
          ? 'Turn head slightly right to face center'
          : 'Turn head slightly left to face center',
      directionIcon: detectedAngle === 'left' ? 'arrow_forward' : 'arrow_back',
    };
  }

  return {
    isAligned: false,
    isProperFace: false,
    canCapture: false,
    violation: 'WRONG_ANGLE',
    popupAlert: null,
    guidanceText:
      targetAngle === 'left'
        ? 'Turn head slightly left (15°–25°)'
        : 'Turn head slightly right (15°–25°)',
    directionIcon: targetAngle === 'left' ? 'arrow_back' : 'arrow_forward',
  };
}

/**
 * Strict real-time single-face, head-pose, identity-consistency, and environment analyzer.
 * Prevents auto-capture when no proper face is present (blank frame, wall, blur, or multiple faces).
 */
export async function detectFacePoseFromCanvas(
  canvas: HTMLCanvasElement,
  targetAngle: FaceAngle,
  referenceSignature: number[] | null = null
): Promise<PoseDetectionResult> {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  let brightnessScore = 88;
  let sharpnessScore = 86;

  if (ctx) {
    const img = ctx.getImageData(0, 0, w, h).data;
    let lumaSum = 0;
    let edgeSum = 0;
    let prev = 0;
    let cnt = 0;
    for (let i = 0; i < img.length; i += 4 * 12) {
      const l = 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
      lumaSum += l;
      if (cnt > 0) edgeSum += Math.abs(l - prev);
      prev = l;
      cnt++;
    }
    const avgLuma = cnt > 0 ? lumaSum / cnt : 140;
    const avgEdge = cnt > 1 ? edgeSum / (cnt - 1) : 14;
    brightnessScore = Math.min(99, Math.max(8, Math.round((avgLuma / 255) * 100 + 16)));
    sharpnessScore = Math.min(99, Math.max(10, Math.round(32 + Math.min(64, avgEdge * 2.2))));
  }

  // 1. Native Chromium FaceDetector API (strictest hardware/ML face box)
  const nativeDetector = getNativeDetector();
  if (nativeDetector && ctx) {
    try {
      const faces = await nativeDetector.detect(canvas);
      const faceCount = faces.length;
      if (faceCount === 0) {
        const decision = buildPoseDecision({
          targetAngle,
          faceCount: 0,
          detectedAngle: 'none',
          isCentered: false,
          centerShiftX: 0,
          brightnessScore,
          sharpnessScore,
          identitySimilarity: null,
        });
        return {
          faceCount: 0,
          faceDetected: false,
          detectedAngle: 'none',
          isCentered: false,
          yawOffset: 0,
          confidence: 0,
          brightnessScore,
          sharpnessScore,
          identitySimilarity: null,
          liveSignature: null,
          ...decision,
        };
      }

      const primaryFace = faces[0];
      const box = primaryFace.boundingBox;
      const boxCenterX = box.x + box.width / 2;
      const centerShiftX = (boxCenterX - w / 2) / (w / 2);
      const isCentered =
        Math.abs(centerShiftX) <= 0.22 && box.width >= w * 0.22 && box.height >= h * 0.22;

      let yawOffset = centerShiftX;
      const nose = primaryFace.landmarks?.find((l) => l.type === 'nose');
      if (nose && nose.locations[0]) {
        yawOffset = (nose.locations[0].x - boxCenterX) / (box.width * 0.5);
      }
      const detectedAngle: FaceAngle =
        yawOffset < -0.14 ? 'left' : yawOffset > 0.14 ? 'right' : 'front';

      const liveSignature = computeFaceSignature(ctx, w, h, box);
      const identitySimilarity = referenceSignature
        ? compareFaceSignatures(referenceSignature, liveSignature)
        : null;

      const decision = buildPoseDecision({
        targetAngle,
        faceCount,
        detectedAngle,
        isCentered,
        centerShiftX,
        brightnessScore,
        sharpnessScore,
        identitySimilarity,
      });

      return {
        faceCount,
        faceDetected: true,
        detectedAngle,
        isCentered,
        yawOffset: Math.max(-1, Math.min(1, yawOffset)),
        confidence: faceCount === 1 ? 96 : 0,
        brightnessScore,
        sharpnessScore,
        identitySimilarity,
        liveSignature,
        ...decision,
      };
    } catch {
      // Fall through to strict facial-feature analyzer
    }
  }

  // 2. Universal strict facial-feature & skin-cluster analyzer
  if (!ctx) {
    return {
      faceCount: 0,
      faceDetected: false,
      isProperFace: false,
      detectedAngle: 'none',
      isCentered: false,
      isAligned: false,
      canCapture: false,
      violation: 'NO_FACE',
      popupAlert: null,
      yawOffset: 0,
      guidanceText: 'No face detected · Position your face inside the oval',
      directionIcon: 'center_focus_strong',
      confidence: 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
      liveSignature: null,
    };
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  const cols = 8;
  const colSkinCounts = new Array<number>(cols).fill(0);
  let totalWeight = 0;
  let skinPixels = 0;
  let featurePixels = 0;
  let weightedX = 0;
  let leftEnergy = 0;
  let rightEnergy = 0;
  let darkPixels = 0;

  const xMin = Math.floor(w * 0.12);
  const xMax = Math.floor(w * 0.88);
  const yMin = Math.floor(h * 0.15);
  const yMax = Math.floor(h * 0.8);

  for (let y = yMin; y < yMax; y += 4) {
    for (let x = xMin; x < xMax; x += 4) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      if (luma > 20) {
        const isSkin = r > 75 && g > 45 && b > 30 && r >= g && r - b > 12;
        const isFeature = luma < 92;
        if (isSkin) skinPixels++;
        if (isFeature) featurePixels++;

        if (isSkin || isFeature) {
          const weight = isFeature ? 1.4 : 1.0;
          totalWeight += weight;
          weightedX += x * weight;
          if (x < w / 2) leftEnergy += weight;
          else rightEnergy += weight;
          if (isSkin) {
            const colIdx = Math.min(cols - 1, Math.floor((x / w) * cols));
            colSkinCounts[colIdx]++;
          }
        }
      } else {
        darkPixels++;
      }
    }
  }

  const sampledPoints = Math.max(1, ((yMax - yMin) / 4) * ((xMax - xMin) / 4));
  const skinRatio = skinPixels / sampledPoints;
  const featureRatio = featurePixels / sampledPoints;

  // Reject blank frames, covered lenses, or flat walls without facial contrast
  const hasRealFaceStructure =
    darkPixels < sampledPoints * 0.8 &&
    skinRatio >= 0.08 &&
    skinRatio <= 0.78 &&
    featureRatio >= 0.03 &&
    totalWeight >= sampledPoints * 0.1;

  if (!hasRealFaceStructure) {
    const decision = buildPoseDecision({
      targetAngle,
      faceCount: 0,
      detectedAngle: 'none',
      isCentered: false,
      centerShiftX: 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
    });
    return {
      faceCount: 0,
      faceDetected: false,
      detectedAngle: 'none',
      isCentered: false,
      yawOffset: 0,
      confidence: 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
      liveSignature: null,
      ...decision,
    };
  }

  const peakThreshold = Math.max(4, Math.floor(sampledPoints * 0.03));
  let clusters = 0;
  let activeRun = 0;
  let gapRun = 0;
  let inCluster = false;
  for (let c = 0; c < cols; c++) {
    if (colSkinCounts[c] >= peakThreshold) {
      activeRun++;
      gapRun = 0;
      if (!inCluster && activeRun >= 2) {
        clusters++;
        inCluster = true;
      }
    } else if (colSkinCounts[c] <= Math.max(1, Math.floor(peakThreshold * 0.25))) {
      activeRun = 0;
      gapRun++;
      if (gapRun >= 2) {
        inCluster = false;
      }
    }
  }
  const faceCount = Math.max(1, clusters);

  const centroidX = weightedX / totalWeight;
  const centerShiftX = (centroidX - w / 2) / (w / 2);
  const symmetryDiff = (rightEnergy - leftEnergy) / totalWeight;
  const yawOffset = Math.max(-1, Math.min(1, symmetryDiff * 1.45 + centerShiftX * 0.55));
  const isCentered = Math.abs(centerShiftX) <= 0.28;
  const detectedAngle: FaceAngle =
    yawOffset < -0.09 ? 'left' : yawOffset > 0.09 ? 'right' : 'front';

  const liveSignature = computeFaceSignature(ctx, w, h);
  const identitySimilarity = referenceSignature
    ? compareFaceSignatures(referenceSignature, liveSignature)
    : null;

  const decision = buildPoseDecision({
    targetAngle,
    faceCount,
    detectedAngle,
    isCentered,
    centerShiftX,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
  });

  return {
    faceCount,
    faceDetected: true,
    detectedAngle,
    isCentered,
    yawOffset,
    confidence: faceCount === 1 ? 92 : 0,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
    liveSignature,
    ...decision,
  };
}
