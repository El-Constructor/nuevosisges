'use client';
import { useActionState } from 'react';
import { accionUnir } from '../acciones';

type C = { id: number; nombre: string };

export function BotonesUnir({ a, b }: { a: C; b: C }) {
  const [estado, accion, enviando] = useActionState(accionUnir, {});
  const boton = (conservar: C, eliminar: C, texto: string) => (
    <form action={accion}>
      <input type="hidden" name="conservar" value={conservar.id} />
      <input type="hidden" name="eliminar" value={eliminar.id} />
      <input type="hidden" name="nombre" value={conservar.nombre} />
      <button className="boton chico" disabled={enviando} title={`Queda ${conservar.nombre}; se elimina ${eliminar.nombre}`}>{texto}</button>
    </form>
  );
  return (
    <div className="fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
      {boton(a, b, 'Dejar el 1')}
      {boton(b, a, 'Dejar el 2')}
      {estado.error && <span className="aviso error chico">{estado.error}</span>}
    </div>
  );
}
