'use client';
import { useActionState, useState } from 'react';
import { accionBaja } from './acciones';

export function BotonBaja({ id, nombre }: { id: number; nombre: string }) {
  const [estado, accion, enviando] = useActionState(accionBaja, {});
  const [abierto, setAbierto] = useState(false);
  if (estado.ok) return <span className="pill">Dada de baja</span>;
  if (!abierto) return <button type="button" className="boton chico" onClick={() => setAbierto(true)}>Dar de baja</button>;
  return (
    <form action={accion} className="fila" style={{ gap: 6 }}>
      <input type="hidden" name="id" value={id} />
      <input type="text" name="motivo" placeholder="Motivo (opcional)" maxLength={200} aria-label={`Motivo de la baja de ${nombre}`} style={{ width: 160 }} />
      <button className="boton peligro chico" disabled={enviando}>Confirmar</button>
      <button type="button" className="boton chico" onClick={() => setAbierto(false)}>No</button>
      {estado.error && <span className="aviso error chico">{estado.error}</span>}
    </form>
  );
}
