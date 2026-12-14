'use client';
export function BotonImprimir() {
  return <button type="button" className="boton" onClick={() => window.print()}>Imprimir</button>;
}
