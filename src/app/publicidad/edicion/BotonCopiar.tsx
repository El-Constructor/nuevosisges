'use client';
import { useState } from 'react';

/** Copia la planilla para pegarla en Excel. */
export function BotonCopiar({ texto }: { texto: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <button type="button" className="boton" onClick={async () => { await navigator.clipboard.writeText(texto); setHecho(true); setTimeout(() => setHecho(false), 2500); }}>
      {hecho ? 'Copiada: pegala en Excel' : 'Copiar planilla'}
    </button>
  );
}
