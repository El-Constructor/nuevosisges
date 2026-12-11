'use client';
import { useActionState, useState } from 'react';
import { accionEliminarContacto } from '../acciones';

export function BotonEliminar({ id, nombre }: { id: number; nombre: string }) {
  const [estado, accion, enviando] = useActionState(accionEliminarContacto, {});
  const [armado, setArmado] = useState(false);
  return (
    <form action={accion} className="fila">
      <input type="hidden" name="id" value={id} />
      {armado ? (
        <>
          <span className="chico">¿Eliminar <b>{nombre}</b>? No se puede deshacer.</span>
          <button className="boton peligro chico" disabled={enviando}>Sí, eliminar</button>
          <button type="button" className="boton chico" onClick={() => setArmado(false)}>No</button>
        </>
      ) : (
        <button type="button" className="boton chico" onClick={() => setArmado(true)}>Eliminar contacto</button>
      )}
      {estado.error && <span className="aviso error">{estado.error}</span>}
    </form>
  );
}
