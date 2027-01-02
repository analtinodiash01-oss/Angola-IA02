import { GoldStar } from './GoldStar';
import { useState } from 'react';
import { apiFetch } from '../lib/apiFetch';

export function PhotoGenerator() {
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/images/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImage(data.image);
    } catch (err) {
      setError((err as Error).message || 'Não foi possível criar a imagem.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 space-y-3">
      <h2 className="font-display text-base font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
        Foto realista
      </h2>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        maxLength={600}
        rows={3}
        placeholder="Ex.: pôr do sol na Baía de Luanda, fotografia realista"
        className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#f7f8fa] dark:bg-[#160305] text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155]"
      />
      <button
        type="button"
        disabled={loading || !prompt.trim()}
        onClick={() => void generate()}
        className="px-4 py-2 text-sm font-semibold text-white bg-[#8a6100] rounded-lg disabled:opacity-45"
      >
        {loading && <><GoldStar size={14} />{' '}</>}
              {loading ? 'A criar…' : 'Criar foto'}
      </button>
      {error && <p role="alert" className="text-sm text-[#dc2626]">{error}</p>}
      {image && (
        <div className="space-y-2">
          <img src={image} alt="Imagem criada por IA" className="w-full max-w-md rounded-xl" />
          <a href={image} download="angola-ia.jpg" className="inline-block text-sm underline text-[#8a6100] dark:text-[#e0a92e]">
            Descarregar
          </a>
        </div>
      )}
    </section>
  );
}
