// Indicador de carregamento; a animação e o brilho estão no index.html.
export function GoldStar({ size = 16 }: { size?: number }) {
  return (
    <svg className="gold-star" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5l2.47 7.1 7.52.16-5.99 4.54 2.17 7.2L12 16.2l-6.17 4.3 2.17-7.2-5.99-4.54 7.52-.16z" />
      <path d="M12 1.5l2.47 7.1 7.52.16-5.99 4.54 2.17 7.2L12 16.2z" fill="#a3121a" />
    </svg>
  );
}
