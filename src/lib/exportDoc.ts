import { StudyDeckItem } from '../types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function markdownToSimpleHtml(md: string): string {
  const escaped = escapeHtml(md);
  const withCode = escaped.replace(
    /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g,
    (_m, _lang, code) => `<pre><code>${code}</code></pre>`
  );
  const lines = withCode.split('\n');
  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      out.push('<br />');
    } else if (/^###\s+/.test(trimmed)) {
      out.push(`<h3>${trimmed.replace(/^###\s+/, '')}</h3>`);
    } else if (/^##\s+/.test(trimmed)) {
      out.push(`<h2>${trimmed.replace(/^##\s+/, '')}</h2>`);
    } else if (/^#\s+/.test(trimmed)) {
      out.push(`<h1>${trimmed.replace(/^#\s+/, '')}</h1>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      out.push(`<p style="margin:4px 0 4px 16px;">• ${trimmed.replace(/^[-*]\s+/, '')}</p>`);
    } else {
      out.push(`<p>${trimmed}</p>`);
    }
  }
  return out
    .join('\n')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function wrapPrintDocument(title: string, bodyHtml: string): string {
  const dateStr = new Date().toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  return `<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)} — Angola IA</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 780px; margin: 40px auto; padding: 0 24px; line-height: 1.65; }
    header { border-bottom: 2px solid #8a6100; padding-bottom: 12px; margin-bottom: 28px; display: flex; justify-content: space-between; align-items: baseline; }
    header strong { color: #8a6100; font-size: 18px; }
    header span { color: #64748b; font-size: 12px; }
    h1 { font-size: 22px; margin-top: 0; }
    h2 { font-size: 17px; color: #8a6100; margin-top: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    h3 { font-size: 15px; margin-top: 18px; }
    pre { background: #0f172a; color: #f1f5f9; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
    code { background: #f1f5f9; padding: 1px 4px; border-radius: 4px; font-size: 13px; }
    pre code { background: transparent; padding: 0; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin: 10px 0; page-break-inside: avoid; }
    .card strong { color: #0f172a; }
    footer { margin-top: 36px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <header><strong>Angola IA</strong><span>${escapeHtml(dateStr)}</span></header>
  <h1>${escapeHtml(title)}</h1>
  ${bodyHtml}
  <footer>Documento exportado pela Angola IA. Abra no navegador e use Imprimir &gt; Guardar como PDF se desejar versão PDF.</footer>
</body>
</html>`;
}

export function exportMessageAsDocument(content: string, title = 'Resposta da Angola IA'): void {
  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'angola-ia';
  const html = wrapPrintDocument(title, markdownToSimpleHtml(content));
  triggerDownload(`${safeSlug}.html`, html, 'text/html;charset=utf-8');
}

export function exportStudyDeckAsDocument(deck: StudyDeckItem): void {
  const cardsHtml = deck.flashcards
    .map(
      (c, i) =>
        `<div class="card"><strong>Cartão ${i + 1}:</strong> ${escapeHtml(c.front)}<br /><span style="color:#8a6100;">Resposta:</span> ${escapeHtml(c.back)}</div>`
    )
    .join('\n');

  const quizHtml = deck.quiz
    .map((q, i) => {
      const opts = q.options
        .map((o, idx) => `<li>${idx === q.answerIndex ? '<strong>' : ''}${escapeHtml(o)}${idx === q.answerIndex ? ' ✓</strong>' : ''}</li>`)
        .join('');
      return `<div class="card"><strong>Questão ${i + 1}:</strong> ${escapeHtml(q.question)}<ol>${opts}</ol><p style="font-size:12px;color:#475569;"><em>Explicação:</em> ${escapeHtml(q.explanation)}</p></div>`;
    })
    .join('\n');

  const body = `
    <p style="color:#475569;">Disciplina: <strong>${escapeHtml(deck.subject)}</strong> · Progresso: ${deck.masteredCount}/${deck.flashcards.length} cartões dominados</p>
    <h2>Resumo</h2>
    ${markdownToSimpleHtml(deck.summary)}
    <h2>Flashcards (${deck.flashcards.length})</h2>
    ${cardsHtml}
    <h2>Quiz com Gabarito (${deck.quiz.length})</h2>
    ${quizHtml}
  `;

  const slug = deck.topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'guia-de-estudo';
  triggerDownload(`${slug}.html`, wrapPrintDocument(deck.topic, body), 'text/html;charset=utf-8');
}
