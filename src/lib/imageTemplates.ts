import { GeneratedImageItem, ImageAspectRatio, ImageModelTemplate } from '../types';

export const IMAGE_ASPECT_RATIOS: Array<{ id: ImageAspectRatio; label: string; dims: string }> = [
  { id: '1:1', label: 'Quadrado (1:1)', dims: '1080×1080' },
  { id: '9:16', label: 'Story / Status (9:16)', dims: '1080×1920' },
  { id: '16:9', label: 'Banner (16:9)', dims: '1280×720' },
  { id: '4:3', label: 'Slide (4:3)', dims: '1200×900' },
  { id: '3:4', label: 'Cartaz / Capa (3:4)', dims: '900×1200' },
];

export const IMAGE_STYLES = [
  'Moderno',
  'Minimalista',
  'Editorial',
  'Vibrante',
  'Tecnológico',
  'Executivo',
  'Geométrico',
] as const;

export const IMAGE_PALETTES: Array<{ id: string; name: string; colors: [string, string, string, string] }> = [
  { id: 'esmeralda', name: 'Esmeralda Angola', colors: ['#0b1f1c', '#0f766e', '#2dd4bf', '#f0fdfa'] },
  { id: 'executiva', name: 'Noite Executiva', colors: ['#0b1120', '#1e293b', '#38bdf8', '#f8fafc'] },
  { id: 'terracota', name: 'Terracota Quente', colors: ['#2b140d', '#c2410c', '#fbbf24', '#fff7ed'] },
  { id: 'minimal', name: 'Minimal Claro', colors: ['#f8fafc', '#0f172a', '#0f766e', '#cbd5e1'] },
  { id: 'ouro', name: 'Ouro & Grafite', colors: ['#111827', '#374151', '#d97706', '#fef3c7'] },
  { id: 'oceano', name: 'Oceano Profundo', colors: ['#0c1a3a', '#1d4ed8', '#67e8f9', '#eff6ff'] },
];

export const BUILT_IN_IMAGE_TEMPLATES: ImageModelTemplate[] = [
  {
    id: 'tpl-post',
    name: 'Post Instagram',
    description: 'Arte quadrada equilibrada com destaque visual e texto limpo.',
    style: 'Moderno',
    aspectRatio: '1:1',
    palette: 'esmeralda',
    promptTemplate: 'Post para redes sociais com composição limpa, título em destaque e elementos geométricos sutis',
  },
  {
    id: 'tpl-story',
    name: 'Status / Story',
    description: 'Layout vertical pronto para WhatsApp Status ou Instagram Stories.',
    style: 'Vibrante',
    aspectRatio: '9:16',
    palette: 'terracota',
    promptTemplate: 'Arte vertical chamativa para story/status com tipografia central forte e fundo em degradê elegante',
  },
  {
    id: 'tpl-banner',
    name: 'Banner / Capa',
    description: 'Formato horizontal para YouTube, apresentações ou cabeçalhos.',
    style: 'Executivo',
    aspectRatio: '16:9',
    palette: 'executiva',
    promptTemplate: 'Banner horizontal moderno com hierarquia clara, formas abstratas à direita e área de leitura à esquerda',
  },
  {
    id: 'tpl-logo',
    name: 'Logótipo / Ícone',
    description: 'Símbolo vetorial limpo e memorável para marcas ou projetos.',
    style: 'Minimalista',
    aspectRatio: '1:1',
    palette: 'ouro',
    promptTemplate: 'Logótipo vetorial minimalista e simétrico com ícone icônico centralizado e excelente equilíbrio negativo',
  },
  {
    id: 'tpl-cartaz',
    name: 'Cartaz / Evento',
    description: 'Pôster vertical com blocos informativos para divulgação.',
    style: 'Editorial',
    aspectRatio: '3:4',
    palette: 'terracota',
    promptTemplate: 'Cartaz editorial elegante com moldura moderna, título impactante e blocos organizados para data e local',
  },
  {
    id: 'tpl-infografico',
    name: 'Infográfico / Esquema',
    description: 'Diagrama claro para estudos, apresentações ou comparações.',
    style: 'Tecnológico',
    aspectRatio: '4:3',
    palette: 'oceano',
    promptTemplate: 'Infográfico vetorial organizado em etapas numeradas com ícones geométricos simples e setas limpas',
  },
  {
    id: 'tpl-capa-ebook',
    name: 'Capa E-book / TCC',
    description: 'Capa editorial refinada para documentos, apostilas e relatórios.',
    style: 'Editorial',
    aspectRatio: '3:4',
    palette: 'minimal',
    promptTemplate: 'Capa minimalista editorial com composição tipográfica limpa, selo discreto e ilustração geométrica elegante',
  },
];

const CUSTOM_TPL_KEY = 'angola_ia_custom_img_templates_v1';
const GALLERY_KEY = 'angola_ia_img_gallery_v1';

export function loadCustomImageTemplates(): ImageModelTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TPL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveCustomImageTemplates(items: ImageModelTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_TPL_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // ignore storage quota
  }
}

export function loadGeneratedGallery(): GeneratedImageItem[] {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveGeneratedGallery(items: GeneratedImageItem[]): void {
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // ignore storage quota
  }
}

export function svgToSafeDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export function downloadSvgFile(svg: string, fileName: string): void {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeSlug(fileName)}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function rasterizeSvg(
  svg: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg'
): Promise<{ dataUrl: string; base64: string; mimeType: 'image/png' | 'image/jpeg' }> {
  const svgUrl = svgToSafeDataUrl(svg);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível converter a imagem SVG.'));
    el.src = svgUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível neste navegador.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const dataUrl = canvas.toDataURL(mimeType, 0.94);
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return { dataUrl, base64, mimeType };
}

export async function downloadRasterizedSvg(
  svg: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg',
  fileName: string
): Promise<void> {
  const { dataUrl } = await rasterizeSvg(svg, width, height, format);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${safeSlug(fileName)}.${format === 'jpeg' ? 'jpg' : 'png'}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function safeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'angola-ia-arte'
  );
}
