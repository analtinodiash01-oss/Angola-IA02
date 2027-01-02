// "Angola IA" com as cores da bandeira, letra a letra.
export function BrandName() {
  return (
    <span className="brand-name" role="img" aria-label="Angola IA">
      {Array.from('Angola IA').map((letter, i) => (
        <span key={i} aria-hidden="true" className={`brand-${i % 3}`}>
          {letter === ' ' ? '\u00a0' : letter}
        </span>
      ))}
    </span>
  );
}
