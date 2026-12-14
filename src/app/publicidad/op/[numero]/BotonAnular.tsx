'use client';
import { useActionState, useState } from 'react';
import { accionAnular } from '../../acciones';

export function BotonAnular({ numero }: { numero: number }) {
  const [estado, accion, enviando] = useActionState(accionAnular, {});
  const [abierto, setAbierto] = useState(false);
  if (!abierto) return <button type="button" className="boton" onClick={() => setAbierto(true)}>Anular OP</button>;
  return (
    <form action={accion} className="fila">
      <input type="hidden" name="numero" value={numero} />
      <label className="campo" style={{ flex: 1 }}>Motivo de la anulación<input type="text" name="motivo" required minLength={3} maxLength={300} autoFocus /></label>
      <button className="boton peligro" style={{ alignSelf: 'end' }} disabled={enviando}>Anular OP {numero}</button>
      <button type="button" className="boton" style={{ alignSelf: 'end' }} onClick={() => setAbierto(false)}>No</button>
      {estado.error && <p className="aviso error">{estado.error}</p>}
    </form>
  );
}
