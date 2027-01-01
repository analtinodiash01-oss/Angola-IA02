import { GoldStar } from './GoldStar';
import { apiFetch } from '../lib/apiFetch';
import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  RotateCcw,
  RotateCw,
  ScanText,
  Send,
  Type,
  Upload,
} from 'lucide-react';
import { ImageAttachment } from '../types';
import { applyAdaptiveScan } from '../lib/imagePrep';
import { MarkdownMessage } from './MarkdownMessage';

type AspectPreset = 'original' | '1:1' | '4:3' | '16:9' | '3:4';

interface EditSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  blur: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  aspect: AspectPreset;
  adaptiveScan: 'off' | 'soft' | 'scan';
  overlayText: string;
  overlayColor: string;
  overlaySize: number;
  overlayPosition: 'top' | 'center' | 'bottom';
}

const DEFAULT_SETTINGS: EditSettings = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  aspect: 'original',
  adaptiveScan: 'off',
  overlayText: '',
  overlayColor: '#ffffff',
  overlaySize: 36,
  overlayPosition: 'bottom',
};

const PRESETS: Array<{ name: string; patch: Partial<EditSettings> }> = [
  { name: 'Original', patch: { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, sepia: 0, blur: 0, adaptiveScan: 'off' } },
  { name: 'Modo Scan (IA)', patch: { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, sepia: 0, blur: 0, adaptiveScan: 'scan' } },
  { name: 'Contraste leve', patch: { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, sepia: 0, blur: 0, adaptiveScan: 'soft' } },
  { name: 'Vívido', patch: { brightness: 106, contrast: 114, saturation: 132, grayscale: 0, sepia: 0, adaptiveScan: 'off' } },
  { name: 'Preto e branco', patch: { brightness: 104, contrast: 122, saturation: 0, grayscale: 100, sepia: 0, adaptiveScan: 'off' } },
  { name: 'Quente', patch: { brightness: 105, contrast: 105, saturation: 112, grayscale: 0, sepia: 28, adaptiveScan: 'off' } },
];

interface PhotoEditorViewProps {
  onSendToAssistant?: (img: ImageAttachment) => void;
  onOpenStudio?: () => void;
  initialImageUrl?: string | null;
  initialImageName?: string;
  onClearInitialImage?: () => void;
}

export function PhotoEditorView({
  onSendToAssistant,
  onOpenStudio,
  initialImageUrl = null,
  initialImageName = 'arte-angola-ia',
  onClearInitialImage,
}: PhotoEditorViewProps = {}) {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('foto-editada');
  const [settings, setSettings] = useState<EditSettings>(DEFAULT_SETTINGS);
  const [showOriginal, setShowOriginal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!initialImageUrl) return;
    const img = new Image();
    img.onload = () => {
      setImageEl(img);
      setFileName(initialImageName || 'arte-angola-ia');
      setSettings(DEFAULT_SETTINGS);
      setAnalysisResult(null);
      onClearInitialImage?.();
    };
    img.src = initialImageUrl;
  }, [initialImageUrl, initialImageName, onClearInitialImage]);

  const [visionPrompt, setVisionPrompt] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function loadFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    setErrorMsg(null);
    setAnalysisResult(null);
    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'foto-editada';
    setFileName(baseName);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setImageEl(img);
        setSettings(DEFAULT_SETTINGS);
      };
      img.onerror = () => setErrorMsg('Não foi possível abrir esta imagem.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = showOriginal ? DEFAULT_SETTINGS : settings;
    const isSwapped = Math.abs(s.rotation) % 180 === 90;
    const rotatedW = isSwapped ? imageEl.naturalHeight : imageEl.naturalWidth;
    const rotatedH = isSwapped ? imageEl.naturalWidth : imageEl.naturalHeight;

    let cropW = rotatedW;
    let cropH = rotatedH;

    if (s.aspect !== 'original') {
      const [rw, rh] = s.aspect.split(':').map(Number);
      const targetRatio = rw / rh;
      const currentRatio = rotatedW / rotatedH;
      if (currentRatio > targetRatio) {
        cropW = Math.round(rotatedH * targetRatio);
      } else {
        cropH = Math.round(rotatedW / targetRatio);
      }
    }

    // Keep preview/export sharp while capping extremely huge raw photos at 1800px max edge.
    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
    canvas.width = Math.max(1, Math.round(cropW * scale));
    canvas.height = Math.max(1, Math.round(cropH * scale));

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturation}%) grayscale(${s.grayscale}%) sepia(${s.sepia}%) blur(${s.blur}px)`;

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);

    const drawW = imageEl.naturalWidth * scale;
    const drawH = imageEl.naturalHeight * scale;
    ctx.drawImage(imageEl, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (!showOriginal && (s.adaptiveScan === 'scan' || s.adaptiveScan === 'soft')) {
      applyAdaptiveScan(ctx, canvas.width, canvas.height, s.adaptiveScan);
    }

    if (s.overlayText.trim() && !showOriginal) {
      ctx.save();
      const fontSize = Math.round(s.overlaySize * (canvas.width / 800));
      ctx.font = `700 ${Math.max(14, fontSize)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = s.overlayColor;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10;
      const y =
        s.overlayPosition === 'top'
          ? canvas.height * 0.12
          : s.overlayPosition === 'center'
          ? canvas.height * 0.5
          : canvas.height * 0.88;
      ctx.fillText(s.overlayText.trim(), canvas.width / 2, y, canvas.width * 0.9);
      ctx.restore();
    }
  }, [imageEl, settings, showOriginal]);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
    const url = canvas.toDataURL(mime, 0.92);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}-angola.${exportFormat === 'jpeg' ? 'jpg' : 'png'}`;
    link.click();
  }

  function handleSendToChat() {
    const canvas = canvasRef.current;
    if (!canvas || !onSendToAssistant) return;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    onSendToAssistant({
      data: base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
      name: settings.adaptiveScan === 'scan' ? `${fileName}-scan.jpg` : `${fileName}.jpg`,
    });
  }

  async function handleAnalyze(customPrompt?: string) {
    const canvas = canvasRef.current;
    if (!canvas || analyzing) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const res = await apiFetch('/api/vision/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: { data: base64, mimeType: 'image/jpeg' },
          prompt:
            customPrompt ||
            visionPrompt.trim() ||
            'Analise esta foto de forma objetiva, leia qualquer texto visível e sugira ajustes simples de iluminação, enquadramento ou contraste.',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao analisar a imagem.');
      }
      setAnalysisResult(data.result || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível analisar a foto.');
    } finally {
      setAnalyzing(false);
    }
  }

  function updateSetting<K extends keyof EditSettings>(key: K, value: EditSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="max-w-[1200px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {!imageEl ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) loadFile(f);
          }}
          className={`bg-white dark:bg-[#111827] border-2 border-dashed rounded-2xl p-7 sm:p-12 text-center space-y-4 transition-colors ${
            dragOver
              ? 'border-[#0f766e] bg-[#ecf7f5]/40 dark:bg-[#0f766e]/15'
              : 'border-[#d6dbe4] dark:border-[#334155]'
          }`}
        >
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf] flex items-center justify-center">
            <ImagePlus className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Editor de Fotos
            </h2>
            <p className="text-sm text-[#526071] dark:text-[#94a3b8] max-w-md mx-auto">
              Ajuste luz, contraste, cor, corte, rotação e texto direto no navegador. Também pode ler documentos, cadernos e exercícios da foto com a Angola IA.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors"
            >
              <Upload className="w-4 h-4" />
              Carregar foto
            </button>
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0f766e] dark:text-[#2dd4bf] bg-[#ecf7f5] dark:bg-[#0f766e]/20 border border-[#0f766e]/25 rounded-lg hover:opacity-90 transition-colors"
              >
                Gerar imagem / modelos
              </button>
            )}
          </div>
          {errorMsg && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{errorMsg}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#e5e8ef] dark:border-[#1f2937]">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Trocar foto
                  </button>
                  <button
                    type="button"
                    onMouseDown={() => setShowOriginal(true)}
                    onMouseUp={() => setShowOriginal(false)}
                    onMouseLeave={() => setShowOriginal(false)}
                    onTouchStart={() => setShowOriginal(true)}
                    onTouchEnd={() => setShowOriginal(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#526071] dark:text-[#94a3b8] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Segurar p/ original
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(DEFAULT_SETTINGS)}
                    className="px-3 py-1.5 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] whitespace-nowrap"
                  >
                    Redefinir
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg')}
                    aria-label="Formato de exportação"
                    className="px-2.5 py-1.5 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg"
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPG</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar
                  </button>
                  {onSendToAssistant && (
                    <button
                      type="button"
                      onClick={handleSendToChat}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf] bg-[#ecf7f5] dark:bg-[#0f766e]/20 border border-[#0f766e]/30 rounded-lg hover:opacity-90 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Enviar p/ chat
                    </button>
                  )}
                </div>
              </div>

              <div className="min-h-[220px] sm:min-h-[300px] max-h-[56dvh] sm:max-h-[540px] flex items-center justify-center bg-[#f1f3f6] dark:bg-[#0f172a] rounded-xl overflow-hidden p-2">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[52dvh] sm:max-h-[500px] object-contain rounded-lg"
                />
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ScanText className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
                  <h3 className="font-display text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                    Análise e leitura com Angola IA
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() =>
                      void handleAnalyze('Extraia fielmente todo o texto visível nesta imagem.')
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] disabled:opacity-50 whitespace-nowrap"
                  >
                    Extrair texto (OCR)
                  </button>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() =>
                      void handleAnalyze(
                        'Se houver um exercício, fórmula, tabela ou código nesta foto, resolva passo a passo de forma clara.'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 disabled:opacity-50 whitespace-nowrap"
                  >
                    Resolver exercício
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={visionPrompt}
                  onChange={(e) => setVisionPrompt(e.target.value)}
                  placeholder="Pergunte algo sobre a foto ou peça sugestões de edição..."
                  className="flex-1 min-w-0 px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                />
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => void handleAnalyze()}
                  className="px-4 py-2.5 sm:py-2 text-xs font-semibold text-white bg-[#0f172a] dark:bg-[#0f766e] rounded-lg hover:bg-[#1e293b] dark:hover:bg-[#0d5f59] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {analyzing && <><GoldStar size={14} />{' '}</>}
              {analyzing ? 'Analisando...' : 'Analisar'}
                </button>
              </div>

              {errorMsg && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{errorMsg}</p>}
              {analysisResult && (
                <div className="pt-2 border-t border-[#e5e8ef] dark:border-[#1f2937] min-w-0">
                  <MarkdownMessage content={analysisResult} />
                </div>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-5 space-y-6">
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#526071] dark:text-[#94a3b8]">Filtros rápidos</h3>
              <div className="grid grid-cols-2 gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, ...preset.patch }))}
                    className="px-3 py-2 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:border-[#0f766e] hover:text-[#0f766e] dark:hover:text-[#2dd4bf] transition-colors"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#e5e8ef] dark:border-[#1f2937]">
              <h3 className="text-xs font-semibold text-[#526071] dark:text-[#94a3b8]">Ajustes de luz e cor</h3>
              {(
                [
                  { key: 'brightness', label: 'Brilho', min: 40, max: 180, unit: '%' },
                  { key: 'contrast', label: 'Contraste', min: 40, max: 180, unit: '%' },
                  { key: 'saturation', label: 'Saturação', min: 0, max: 200, unit: '%' },
                  { key: 'grayscale', label: 'Preto e branco', min: 0, max: 100, unit: '%' },
                  { key: 'sepia', label: 'Tom quente', min: 0, max: 100, unit: '%' },
                  { key: 'blur', label: 'Suavizar / desfoque', min: 0, max: 10, unit: 'px' },
                ] as const
              ).map((slider) => (
                <label key={slider.key} className="block space-y-1">
                  <div className="flex justify-between text-xs text-[#526071] dark:text-[#94a3b8]">
                    <span>{slider.label}</span>
                    <span className="font-mono tabular-nums">
                      {settings[slider.key]}
                      {slider.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    value={settings[slider.key]}
                    onChange={(e) => updateSetting(slider.key, Number(e.target.value))}
                    className="w-full accent-[#0f766e]"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-3 pt-4 border-t border-[#e5e8ef] dark:border-[#1f2937]">
              <h3 className="text-xs font-semibold text-[#526071] dark:text-[#94a3b8]">Enquadramento e rotação</h3>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  title="Girar à esquerda"
                  onClick={() => updateSetting('rotation', settings.rotation - 90)}
                  className="p-2 flex items-center justify-center text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Girar à direita"
                  onClick={() => updateSetting('rotation', settings.rotation + 90)}
                  className="p-2 flex items-center justify-center text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Espelhar horizontal"
                  onClick={() => updateSetting('flipH', !settings.flipH)}
                  className={`p-2 flex items-center justify-center border rounded-lg ${
                    settings.flipH
                      ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                      : 'border-[#e5e8ef] dark:border-[#334155] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                  }`}
                >
                  <FlipHorizontal className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Espelhar vertical"
                  onClick={() => updateSetting('flipV', !settings.flipV)}
                  className={`p-2 flex items-center justify-center border rounded-lg ${
                    settings.flipV
                      ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                      : 'border-[#e5e8ef] dark:border-[#334155] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                  }`}
                >
                  <FlipVertical className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['original', '1:1', '4:3', '16:9', '3:4'] as AspectPreset[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => updateSetting('aspect', ratio)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                      settings.aspect === ratio
                        ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                        : 'border-[#e5e8ef] dark:border-[#334155] text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]'
                    }`}
                  >
                    {ratio === 'original' ? 'Orig' : ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#e5e8ef] dark:border-[#1f2937]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526071] dark:text-[#94a3b8]">
                <Type className="w-3.5 h-3.5" />
                <span>Texto sobre a foto</span>
              </div>
              <input
                type="text"
                maxLength={80}
                value={settings.overlayText}
                onChange={(e) => updateSetting('overlayText', e.target.value)}
                placeholder="Legenda ou título..."
                className="w-full px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.overlayColor}
                  onChange={(e) => updateSetting('overlayColor', e.target.value)}
                  aria-label="Cor do texto"
                  className="w-8 h-8 rounded border border-[#e5e8ef] dark:border-[#334155] bg-white dark:bg-[#0b1120] cursor-pointer"
                />
                <select
                  value={settings.overlayPosition}
                  onChange={(e) =>
                    updateSetting('overlayPosition', e.target.value as 'top' | 'center' | 'bottom')
                  }
                  aria-label="Posição do texto"
                  className="flex-1 px-2.5 py-1.5 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg"
                >
                  <option value="top">Topo</option>
                  <option value="center">Centro</option>
                  <option value="bottom">Base</option>
                </select>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
