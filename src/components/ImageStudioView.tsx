import { PhotoGenerator } from './PhotoGenerator';
import { apiFetch } from '../lib/apiFetch';
import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Image as ImageIcon,
  Loader2,
  Palette,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  GeneratedImageItem,
  ImageAspectRatio,
  ImageAttachment,
  ImageModelTemplate,
} from '../types';
import {
  BUILT_IN_IMAGE_TEMPLATES,
  downloadRasterizedSvg,
  downloadSvgFile,
  IMAGE_ASPECT_RATIOS,
  IMAGE_PALETTES,
  IMAGE_STYLES,
  loadCustomImageTemplates,
  loadGeneratedGallery,
  rasterizeSvg,
  saveCustomImageTemplates,
  saveGeneratedGallery,
  svgToSafeDataUrl,
} from '../lib/imageTemplates';

export interface StudioPrefill {
  title?: string;
  prompt: string;
  style?: string;
  aspectRatio?: ImageAspectRatio;
}

interface ImageStudioViewProps {
  prefill?: StudioPrefill | null;
  onClearPrefill?: () => void;
  onSendToEditor?: (dataUrl: string, fileName: string) => void;
  onSendToAssistant?: (img: ImageAttachment) => void;
  onGeneratedSuccess?: () => void;
}

export function ImageStudioView({
  prefill = null,
  onClearPrefill,
  onSendToEditor,
  onSendToAssistant,
  onGeneratedSuccess,
}: ImageStudioViewProps) {
  const [customTemplates, setCustomTemplates] = useState<ImageModelTemplate[]>(() =>
    loadCustomImageTemplates()
  );
  const [gallery, setGallery] = useState<GeneratedImageItem[]>(() => loadGeneratedGallery());

  const [activeTemplateId, setActiveTemplateId] = useState<string>('tpl-post');
  const [prompt, setPrompt] = useState('');
  const [headline, setHeadline] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [style, setStyle] = useState<string>('Moderno');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('1:1');
  const [paletteId, setPaletteId] = useState<string>('esmeralda');

  const [newModelName, setNewModelName] = useState('');
  const [showSaveModel, setShowSaveModel] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeArt, setActiveArt] = useState<GeneratedImageItem | null>(() => {
    const existing = loadGeneratedGallery();
    return existing[0] ?? null;
  });

  useEffect(() => {
    if (!prefill) return;
    setPrompt(prefill.prompt || '');
    if (prefill.title) setHeadline(prefill.title);
    if (prefill.style && (IMAGE_STYLES as readonly string[]).includes(prefill.style)) {
      setStyle(prefill.style);
    }
    if (prefill.aspectRatio) {
      setAspectRatio(prefill.aspectRatio);
    }
    setActiveTemplateId('custom');
    onClearPrefill?.();
  }, [prefill, onClearPrefill]);

  const allTemplates = [...BUILT_IN_IMAGE_TEMPLATES, ...customTemplates];
  const selectedPalette =
    IMAGE_PALETTES.find((p) => p.id === paletteId) ?? IMAGE_PALETTES[0];

  function applyTemplate(tpl: ImageModelTemplate) {
    setActiveTemplateId(tpl.id);
    setStyle(tpl.style);
    setAspectRatio(tpl.aspectRatio);
    setPaletteId(tpl.palette);
    setPrompt(tpl.promptTemplate);
    setErrorMsg(null);
  }

  function handleSaveModel(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = newModelName.trim().slice(0, 36);
    if (!cleanName || customTemplates.length >= 12) return;
    const nextTpl: ImageModelTemplate = {
      id: `user-tpl-${Date.now()}`,
      name: cleanName,
      description: `${style} · ${aspectRatio}`,
      style,
      aspectRatio,
      palette: paletteId,
      promptTemplate: prompt.trim() || `Arte no estilo ${style.toLowerCase()}`,
      isCustom: true,
    };
    const next = [nextTpl, ...customTemplates].slice(0, 12);
    setCustomTemplates(next);
    saveCustomImageTemplates(next);
    setActiveTemplateId(nextTpl.id);
    setNewModelName('');
    setShowSaveModel(false);
  }

  function handleDeleteModel(id: string) {
    const next = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(next);
    saveCustomImageTemplates(next);
    if (activeTemplateId === id) setActiveTemplateId('tpl-post');
  }

  async function handleGenerate(e?: React.FormEvent) {
    e?.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || generating) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const tpl = allTemplates.find((t) => t.id === activeTemplateId);
      const res = await apiFetch('/api/images/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleanPrompt,
          headline: headline.trim(),
          subtitle: subtitle.trim(),
          style,
          aspectRatio,
          templateName: tpl?.name ?? 'Livre',
          paletteColors: selectedPalette.colors,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao gerar imagem.');
      }

      const item: GeneratedImageItem = {
        id: `img-${Date.now()}`,
        title: data.title || headline.trim() || cleanPrompt.slice(0, 50),
        prompt: cleanPrompt,
        style,
        aspectRatio: data.aspectRatio || aspectRatio,
        palette: paletteId,
        svg: data.svg,
        width: data.width || 1080,
        height: data.height || 1080,
        createdAt: Date.now(),
      };

      setActiveArt(item);
      const nextGallery = [item, ...gallery.filter((g) => g.id !== item.id)].slice(0, 8);
      setGallery(nextGallery);
      saveGeneratedGallery(nextGallery);
      onGeneratedSuccess?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível gerar a imagem agora.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleExport(format: 'png' | 'jpeg' | 'svg') {
    if (!activeArt) return;
    setExporting(format);
    setErrorMsg(null);
    try {
      if (format === 'svg') {
        downloadSvgFile(activeArt.svg, activeArt.title);
      } else {
        await downloadRasterizedSvg(
          activeArt.svg,
          activeArt.width,
          activeArt.height,
          format,
          activeArt.title
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao exportar arquivo.');
    } finally {
      setExporting(null);
    }
  }

  async function handleSendEditor() {
    if (!activeArt || !onSendToEditor) return;
    setExporting('editor');
    setErrorMsg(null);
    try {
      const { dataUrl } = await rasterizeSvg(
        activeArt.svg,
        activeArt.width,
        activeArt.height,
        'png'
      );
      onSendToEditor(dataUrl, activeArt.title || 'arte-angola-ia');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao abrir no Editor.');
    } finally {
      setExporting(null);
    }
  }

  async function handleSendChat() {
    if (!activeArt || !onSendToAssistant) return;
    setExporting('chat');
    setErrorMsg(null);
    try {
      const { dataUrl, base64, mimeType } = await rasterizeSvg(
        activeArt.svg,
        activeArt.width,
        activeArt.height,
        'jpeg'
      );
      onSendToAssistant({
        data: base64,
        mimeType,
        previewUrl: dataUrl,
        name: `${activeArt.title.slice(0, 32) || 'arte'}.jpg`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar para o chat.');
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="max-w-[1220px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6">
      <PhotoGenerator />
      {/* Models / Templates Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf]" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Modelos de imagem
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowSaveModel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] bg-[#ecf7f5] dark:bg-[#0f766e]/20 rounded-lg hover:opacity-90 whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Criar meu modelo
          </button>
        </div>

        {showSaveModel && (
          <form
            onSubmit={handleSaveModel}
            className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl p-3.5 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              maxLength={36}
              required
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
              placeholder="Nome do modelo (ex: Flyer da Loja, Capa de Aula...)"
              className="flex-1 min-w-0 px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
            />
            <button
              type="submit"
              disabled={!newModelName.trim() || customTemplates.length >= 12}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-45 whitespace-nowrap"
            >
              Salvar modelo atual
            </button>
          </form>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {allTemplates.map((tpl) => {
            const active = activeTemplateId === tpl.id;
            return (
              <div
                key={tpl.id}
                className={`group shrink-0 flex items-center gap-1.5 rounded-xl border px-3 py-2 transition-colors ${
                  active
                    ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20'
                    : 'border-[#e5e8ef] dark:border-[#1f2937] bg-white dark:bg-[#111827] hover:border-[#0f766e]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="text-left min-w-0"
                >
                  <span
                    className={`block text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                        : 'text-[#0f172a] dark:text-[#f1f5f9]'
                    }`}
                  >
                    {tpl.isCustom ? `★ ${tpl.name}` : tpl.name}
                  </span>
                  <span className="block text-[11px] text-[#526071] dark:text-[#94a3b8] whitespace-nowrap">
                    {tpl.aspectRatio} · {tpl.style}
                  </span>
                </button>
                {tpl.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteModel(tpl.id)}
                    aria-label={`Remover modelo ${tpl.name}`}
                    className="p-1 text-[#7a869a] hover:text-[#dc2626] shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-5 space-y-4"
        >
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Descreva o que deseja gerar
            </span>
            <textarea
              rows={3}
              required
              maxLength={1200}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ex: Banner moderno para curso de Programação em Python em Luanda, com elementos geométricos de código e laptop..."
              className="w-full px-3 py-2.5 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e] resize-y"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Título na arte (opcional)
              </span>
              <input
                type="text"
                maxLength={100}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Ex: Curso Python 2026"
                className="w-full px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Subtítulo (opcional)
              </span>
              <input
                type="text"
                maxLength={160}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ex: Inscrições abertas"
                className="w-full px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Proporção
              </span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as ImageAspectRatio)}
                className="w-full px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              >
                {IMAGE_ASPECT_RATIOS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Estilo visual
              </span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              >
                {IMAGE_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
              Paleta de cores
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {IMAGE_PALETTES.map((pal) => {
                const active = paletteId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setPaletteId(pal.id)}
                    className={`flex flex-col gap-1.5 p-2 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20'
                        : 'border-[#e5e8ef] dark:border-[#334155] hover:border-[#0f766e]/50'
                    }`}
                  >
                    <div className="flex gap-1">
                      {pal.colors.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-[#0f172a] dark:text-[#e2e8f0] truncate">
                      {pal.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={generating || !prompt.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-xl hover:bg-[#0d5f59] disabled:opacity-50 transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Criando arte...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Gerar imagem
              </>
            )}
          </button>

          <p className="text-[11px] text-[#7a869a] dark:text-[#64748b] leading-relaxed">
            Gera artes vetoriais reais (logótipos, banners, cartazes, posts e infográficos) exportáveis em alta resolução PNG, JPG ou SVG sem custo extra.
          </p>
        </form>

        {/* Preview Column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="min-h-[280px] sm:min-h-[380px] max-h-[60dvh] flex items-center justify-center bg-[#f1f3f6] dark:bg-[#0b1120] rounded-xl overflow-hidden p-4">
              {generating ? (
                <div className="flex flex-col items-center gap-2.5 text-[#526071] dark:text-[#94a3b8]">
                  <Loader2 className="w-7 h-7 animate-spin text-[#0f766e] dark:text-[#2dd4bf]" />
                  <p className="text-sm font-medium">Desenhando sua arte com Angola IA...</p>
                </div>
              ) : activeArt ? (
                <img
                  src={svgToSafeDataUrl(activeArt.svg)}
                  alt={activeArt.title}
                  className="max-w-full max-h-[54dvh] w-auto h-auto rounded-lg shadow-sm bg-white"
                />
              ) : (
                <div className="text-center space-y-2 max-w-sm">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf] flex items-center justify-center">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                    Escolha um modelo ou descreva sua imagem
                  </p>
                  <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
                    As artes criadas aparecem aqui prontas para baixar em PNG, JPG ou SVG e editar no Editor de Fotos.
                  </p>
                </div>
              )}
            </div>

            {activeArt && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e5e8ef] dark:border-[#1f2937]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate max-w-[260px]">
                    {activeArt.title}
                  </p>
                  <p className="text-[11px] text-[#526071] dark:text-[#94a3b8] tabular-nums">
                    {activeArt.width}×{activeArt.height}px · {activeArt.style}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={() => void handleExport('png')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PNG
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={() => void handleExport('jpeg')}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] disabled:opacity-50"
                  >
                    JPG
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(exporting)}
                    onClick={() => void handleExport('svg')}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] disabled:opacity-50"
                  >
                    SVG
                  </button>
                  {onSendToEditor && (
                    <button
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => void handleSendEditor()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#0f766e]/30 rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 disabled:opacity-50"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Editar
                    </button>
                  )}
                  {onSendToAssistant && (
                    <button
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => void handleSendChat()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#0f766e]/30 rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Chat
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Local Gallery */}
          {gallery.length > 0 && (
            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#526071] dark:text-[#94a3b8]">
                  Artes recentes ({gallery.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setGallery([]);
                    saveGeneratedGallery([]);
                  }}
                  className="text-[11px] text-[#7a869a] hover:text-[#dc2626]"
                >
                  Limpar galeria
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {gallery.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveArt(item)}
                    className={`rounded-lg overflow-hidden border p-1 bg-white transition-all ${
                      activeArt?.id === item.id
                        ? 'border-[#0f766e] ring-2 ring-[#0f766e]/25'
                        : 'border-[#e5e8ef] dark:border-[#334155] hover:border-[#0f766e]/60'
                    }`}
                  >
                    <img
                      src={svgToSafeDataUrl(item.svg)}
                      alt={item.title}
                      className="w-full aspect-square object-contain"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
