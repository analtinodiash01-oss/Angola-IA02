import React, { useEffect, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, RotateCw, ScanText, Sparkles, X } from 'lucide-react';
import { ImageAttachment } from '../types';
import {
  CropRect,
  FULL_CROP,
  renderPreparedImage,
  ScanMode,
} from '../lib/imagePrep';

interface ImagePrepModalProps {
  attachment: ImageAttachment;
  onApply: (prepared: ImageAttachment) => void;
  onClose: () => void;
}

export function ImagePrepModal({ attachment, onApply, onClose }: ImagePrepModalProps) {
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [scanMode, setScanMode] = useState<ScanMode>('original');
  const [crop, setCrop] = useState<CropRect>(FULL_CROP);
  const [rotatedPreviewUrl, setRotatedPreviewUrl] = useState<string>(attachment.previewUrl);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Drag-to-crop state (pointer coordinates relative to the displayed image)
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const imgBoxRef = useRef<HTMLDivElement>(null);

  // Generate rotated + filtered preview so user immediately sees lighting/contrast improvement
  useEffect(() => {
    let active = true;
    setProcessing(true);
    setErrorMsg(null);
    void renderPreparedImage(attachment.previewUrl, attachment.name, {
      rotation,
      crop: FULL_CROP,
      scanMode,
      maxDimension: 1200,
      quality: 0.85,
    })
      .then((res) => {
        if (active) setRotatedPreviewUrl(res.previewUrl);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Erro ao preparar prévia.');
      })
      .finally(() => {
        if (active) setProcessing(false);
      });
    return () => {
      active = false;
    };
  }, [attachment.previewUrl, attachment.name, rotation, scanMode]);

  function getRelativePoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const el = imgBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const pt = getRelativePoint(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart(pt);
    setCrop({ x: pt.x, y: pt.y, w: 0.01, h: 0.01 });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart) return;
    const pt = getRelativePoint(e.clientX, e.clientY);
    if (!pt) return;
    const x = Math.min(dragStart.x, pt.x);
    const y = Math.min(dragStart.y, pt.y);
    const w = Math.max(0.04, Math.abs(pt.x - dragStart.x));
    const h = Math.max(0.04, Math.abs(pt.y - dragStart.y));
    setCrop({ x, y, w, h });
  }

  function handlePointerUp() {
    if (!dragStart) return;
    setDragStart(null);
    setCrop((prev) => (prev.w < 0.06 || prev.h < 0.06 ? FULL_CROP : prev));
  }

  function rotateBy(delta: 90 | -90) {
    setRotation((prev) => (((prev + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270);
    setCrop(FULL_CROP);
  }

  async function handleConfirm() {
    setProcessing(true);
    setErrorMsg(null);
    try {
      const prepared = await renderPreparedImage(attachment.previewUrl, attachment.name, {
        rotation,
        crop,
        scanMode,
        maxDimension: 1920,
        quality: 0.88,
      });
      onApply({
        data: prepared.data,
        mimeType: prepared.mimeType,
        previewUrl: prepared.previewUrl,
        name: prepared.name,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao aplicar ajustes.');
    } finally {
      setProcessing(false);
    }
  }

  const isCropped = crop.x > 0.01 || crop.y > 0.01 || crop.w < 0.98 || crop.h < 0.98;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Preparar foto para leitura da IA"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e8ef] dark:border-[#1f2937] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#0f172a] dark:text-[#f1f5f9] flex items-center gap-2">
              <ScanText className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
              Preparar foto para leitura
            </h2>
            <p className="text-[11px] text-[#526071] dark:text-[#94a3b8]">
              Arraste sobre a foto para recortar apenas a questão ou fórmula desejada.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-3.5 sm:p-4 bg-[#f1f3f6] dark:bg-[#0b1120] flex items-center justify-center">
          <div
            ref={imgBoxRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative inline-block max-w-full select-none touch-none cursor-crosshair rounded-lg overflow-hidden shadow-sm"
          >
            <img
              src={rotatedPreviewUrl}
              alt="Pré-visualização para recorte"
              draggable={false}
              className="block max-h-[50dvh] w-auto max-w-full object-contain pointer-events-none"
            />
            {isCropped && (
              <>
                <div
                  className="pointer-events-none absolute border-2 border-[#0f766e] dark:border-[#2dd4bf] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`,
                  }}
                />
              </>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#e5e8ef] dark:border-[#1f2937] space-y-3 bg-white dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'original', label: 'Original' },
                  { id: 'soft', label: 'Contraste leve' },
                  { id: 'scan', label: 'Modo Scan' },
                ] as Array<{ id: ScanMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScanMode(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    scanMode === opt.id
                      ? 'border-[#0f766e] bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                      : 'border-[#e5e8ef] dark:border-[#334155] text-[#526071] dark:text-[#cbd5e1] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                  }`}
                >
                  {opt.id === 'scan' && <Sparkles className="w-3 h-3" />}
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => rotateBy(-90)}
                title="Girar 90° à esquerda"
                aria-label="Girar à esquerda"
                className="w-8 h-8 rounded-lg border border-[#e5e8ef] dark:border-[#334155] flex items-center justify-center text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => rotateBy(90)}
                title="Girar 90° à direita"
                aria-label="Girar à direita"
                className="w-8 h-8 rounded-lg border border-[#e5e8ef] dark:border-[#334155] flex items-center justify-center text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              {isCropped && (
                <button
                  type="button"
                  onClick={() => setCrop(FULL_CROP)}
                  className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium text-[#526071] dark:text-[#cbd5e1] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
                >
                  <Crop className="w-3.5 h-3.5" />
                  Inteira
                </button>
              )}
            </div>
          </div>

          {errorMsg && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{errorMsg}</p>}

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-[#7a869a] dark:text-[#64748b]">
              {scanMode === 'scan'
                ? 'Modo Scan remove sombras e realça caneta azul e lápis.'
                : 'Dica: recorte páginas densas em blocos para reduzir erros.'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs font-medium text-[#526071] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleConfirm()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {processing ? 'Aplicando...' : 'Usar foto'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
