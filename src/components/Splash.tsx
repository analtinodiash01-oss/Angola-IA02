// Ecrã de carregamento; os estilos estão no index.html.
export function Splash() {
  return (
    <div className="splash" role="status" aria-label="A carregar Angola IA">
      <svg className="orbit" width="96" height="96" viewBox="0 0 100 100" aria-hidden="true">
        <g fill="none" strokeLinecap="round">
          <path d="M86.8 34.4A40 40 0 0 1 80.6 75.7M10.7 57.6A40 40 0 0 0 18.9 75.2" stroke="#fff" strokeWidth="9" />
          <path d="M86.8 34.4A40 40 0 0 1 80.6 75.7M10.7 57.6A40 40 0 0 0 18.9 75.2" stroke="#a3121a" strokeWidth="6" />
        </g>
        <g transform="translate(6.9 63.2) scale(1)">
          <path d="M12 1.5l2.47 7.1 7.52.16-5.99 4.54 2.17 7.2L12 16.2l-6.17 4.3 2.17-7.2-5.99-4.54 7.52-.16z" fill="#e6b325" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M12 1.5l2.47 7.1 7.52.16-5.99 4.54 2.17 7.2L12 16.2z" fill="#a3121a" />
        </g>
      </svg>
    </div>
  );
}
