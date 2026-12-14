export type PaperType = 'thermal' | 'a4';
export type PaperWidth = '58' | '80' | '72' | '210';

export const PAPER_TYPES: Array<{ id: PaperType; label: string }> = [
  { id: 'thermal', label: 'Thermal roll' },
  { id: 'a4', label: 'A4 sheet' },
];

export const THERMAL_WIDTHS: Array<{ id: PaperWidth; label: string }> = [
  { id: '58', label: '58 mm' },
  { id: '72', label: '72 mm' },
  { id: '80', label: '80 mm' },
];

export function paperWidthMm(settings: {
  paper_type?: string;
  paper_width?: string;
}): number {
  if (settings.paper_type === 'a4') return 190;
  const w = String(settings.paper_width || '80');
  if (w === '58') return 58;
  if (w === '72') return 72;
  if (w === '80') return 80;
  return 80;
}

export function paperWidthCss(settings: {
  paper_type?: string;
  paper_width?: string;
}): string {
  return `${paperWidthMm(settings)}mm`;
}
