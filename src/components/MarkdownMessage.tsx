import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Check, Copy } from 'lucide-react';
import { sanitizeSafeUrl } from '../lib/utils';

interface CodeBlockProps {
  className?: string;
  children: React.ReactNode;
}

function CodeBlock({ className, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const language = /language-([\w+-]+)/.exec(className || '')?.[1] || 'código';
  const codeText = String(children).replace(/\n$/, '');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="my-3 max-w-full min-w-0 rounded-xl overflow-hidden bg-[#0f172a] dark:bg-[#0f0203] border border-[#371015] text-[#e2e8f0]">
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#371015]/70 dark:bg-[#1c0507] border-b border-[#334155]/60">
        <span className="text-xs font-mono text-[#cbd5e1] truncate">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 text-xs text-[#cbd5e1] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#f0c35a]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copiado' : 'Copiar código'}
        </button>
      </div>
      <pre className="p-3 sm:p-4 max-w-full overflow-x-auto text-[12px] sm:text-[13px] leading-relaxed font-mono">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

export function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="min-w-0 max-w-full overflow-hidden text-sm sm:text-[15px] leading-[1.68] text-[#0f172a] dark:text-[#e2e8f0] space-y-2.5 break-words [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h2 className="font-display text-lg font-semibold text-[#0f172a] dark:text-[#f8fafc] mt-4 mb-1.5">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="font-display text-base font-semibold text-[#0f172a] dark:text-[#f8fafc] mt-3.5 mb-1">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="font-display text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc] mt-3 mb-1">
              {children}
            </h4>
          ),
          p: ({ children }) => <p className="leading-[1.68]">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 marker:text-[#8a6100] dark:marker:text-[#e0a92e]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 marker:text-[#8a6100] dark:marker:text-[#e0a92e] marker:font-medium">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-[1.62]">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="py-2 text-[#526071] dark:text-[#cbd5e1] italic border border-[#e5e8ef] dark:border-[#46161c] bg-[#f7f8fa] dark:bg-[#220609] rounded-lg px-4">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-[#e5e8ef] dark:border-[#46161c] my-3" />,
          a: ({ href, children }) => {
            const safe = sanitizeSafeUrl(href);
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8a6100] dark:text-[#e0a92e] underline underline-offset-2 hover:text-[#6f4e00] dark:hover:text-[#f0c35a]"
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="my-3 max-w-full overflow-x-auto border border-[#e5e8ef] dark:border-[#46161c] rounded-xl">
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#f7f8fa] dark:bg-[#220609] border-b border-[#e5e8ef] dark:border-[#46161c]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-semibold text-[#0f172a] dark:text-[#f1f5f9] whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-t border-[#e5e8ef] dark:border-[#46161c] text-[#334155] dark:text-[#cbd5e1]">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return (
              <code className="px-1.5 py-0.5 text-[13px] font-mono bg-[#eef2f6] dark:bg-[#371015] text-[#0f172a] dark:text-[#e2e8f0] rounded-md">
                {children}
              </code>
            );
          },
        }}
      >
        {content.replace(/US\$/g, 'US\\$')}
      </ReactMarkdown>
    </div>
  );
}
