import type { CapturedFaceFrame, FaceAngle, FaceExtractionRecord } from '@/state/types';

export function buildStudentFolderPath(
  department: string,
  batch: string,
  regNumber: string
): string {
  const dept = (department || 'CSE').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cleanBatch = (batch || '2022-2026').replace(/[–\s]/g, '-');
  const reg = regNumber.trim().toUpperCase();
  return `students/${dept}/${cleanBatch}/${reg}`;
}

export function analyzeCanvasMetrics(canvas: HTMLCanvasElement): {
  brightnessScore: number;
  qualityScore: number;
} {
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { brightnessScore: 88, qualityScore: 94 };
    const { width, height } = canvas;
    const sample = ctx.getImageData(
      Math.floor(width * 0.2),
      Math.floor(height * 0.2),
      Math.max(1, Math.floor(width * 0.6)),
      Math.max(1, Math.floor(height * 0.6))
    ).data;
    let sumLuma = 0;
    let prevLuma = 0;
    let edgeSum = 0;
    const step = 16;
    let count = 0;
    for (let i = 0; i < sample.length; i += 4 * step) {
      const luma = 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
      sumLuma += luma;
      if (count > 0) edgeSum += Math.abs(luma - prevLuma);
      prevLuma = luma;
      count++;
    }
    const avgLuma = count > 0 ? sumLuma / count : 140;
    const avgEdge = count > 1 ? edgeSum / (count - 1) : 14;
    const brightnessScore = Math.min(99, Math.max(62, Math.round((avgLuma / 255) * 100 + 25)));
    const qualityScore = Math.min(99, Math.max(78, Math.round(75 + Math.min(24, avgEdge * 1.4))));
    return { brightnessScore, qualityScore };
  } catch {
    return { brightnessScore: 88, qualityScore: 94 };
  }
}

export function drawSyntheticFacePose(
  canvas: HTMLCanvasElement,
  angle: FaceAngle,
  studentName: string,
  regNumber: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Clean institutional studio background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#E6F7FF');
  bg.addColorStop(1, '#F7FAFC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle alignment guide ring
  ctx.strokeStyle = '#A3C1DA';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 - 10, w * 0.28, h * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const offsetX =
    angle === 'left_full' || angle === 'left'
      ? -24
      : angle === 'left_partial'
      ? -13
      : angle === 'right_full' || angle === 'right'
      ? 24
      : angle === 'right_partial'
      ? 13
      : 0;

  // Shoulders
  ctx.fillStyle = '#005FCC';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.86, w * 0.28, h * 0.16, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Head oval
  ctx.fillStyle = '#F2C9A5';
  ctx.strokeStyle = '#123047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(w / 2 + offsetX * 0.4, h * 0.45, 52, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = '#123047';
  ctx.beginPath();
  ctx.ellipse(w / 2 + offsetX * 0.35, h * 0.31, 50, 26, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Eyes & smile shifted by pose angle
  ctx.fillStyle = '#123047';
  ctx.beginPath();
  ctx.arc(w / 2 - 18 + offsetX, h * 0.43, 4.5, 0, Math.PI * 2);
  ctx.arc(w / 2 + 18 + offsetX, h * 0.43, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#8B4513';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2 + offsetX, h * 0.54, 14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Bottom metadata strip
  ctx.fillStyle = 'rgba(18, 48, 71, 0.85)';
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.fillText(`${regNumber} · ${angle.toUpperCase()} POSE`, 12, h - 13);
  ctx.font = '400 10px Inter, sans-serif';
  ctx.fillText(studentName.slice(0, 20), w - 125, h - 13);
}

export function buildSampleExtraction(
  department: string,
  batch: string,
  regNumber: string,
  studentName: string
): FaceExtractionRecord {
  const folderPath = buildStudentFolderPath(department, batch, regNumber);
  const angles: Array<{ angle: FaceAngle; label: string }> = [
    { angle: 'front', label: 'Front (0°)' },
    { angle: 'left_partial', label: 'Partial Left (35°)' },
    { angle: 'left_full', label: 'Full Left (90°)' },
    { angle: 'right_partial', label: 'Partial Right (35°)' },
    { angle: 'right_full', label: 'Full Right (90°)' },
  ];

  const frames: CapturedFaceFrame[] = angles.map(({ angle, label }, idx) => {
    let dataUrl = '';
    let sizeBytes = 24800 + idx * 1420;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 360;
      drawSyntheticFacePose(canvas, angle, studentName, regNumber);
      dataUrl = canvas.toDataURL('image/png');
      sizeBytes = Math.round((dataUrl.length * 3) / 4);
    }
    return {
      angle,
      label,
      fileName: `${regNumber}_${angle}.png`,
      storagePath: `${folderPath}/${angle}.png`,
      dataUrl,
      sizeBytes,
      qualityScore: 95 - idx,
      brightnessScore: 90,
      capturedAt: '14 Dec 2026, 08:15 AM',
    };
  });

  return {
    folderPath,
    embeddingHash: `EMB-${regNumber}-V24`,
    livenessScore: 98,
    captureMode: 'synthetic',
    recordingFileName: `${regNumber}_scan.webm`,
    recordingDurationSec: 4,
    recordingMimeType: 'video/webm',
    extractedAt: '14 Dec 2026, 08:15 AM',
    frames,
  };
}

export function downloadDataUrl(dataUrl: string, fileName: string): void {
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
}
