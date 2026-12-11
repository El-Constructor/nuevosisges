'use client';
import { useActionState } from 'react';
import { accionCambiarClave, type EstadoClave } from './acciones';

export function FormularioClave({ provisoria, largoMinimo }: { provisoria: boolean; largoMinimo: number }) {
  const [estado, accion, enviando] = useActionState<EstadoClave, FormData>(accionCambiarClave, {});
  return (
    <form action={accion} className="panel" style={{ width: 'min(420px, 100%)', display: 'grid', gap: 14 }}>
      <h1>{provisoria ? 'Elegí tu contraseña' : 'Cambiar contraseña'}</h1>
      {provisoria && <p className="aviso info">Estás usando una contraseña provisoria. Elegí una propia para seguir.</p>}
      <label className="campo">
        {provisoria ? 'Contraseña provisoria' : 'Contraseña actual'}
        <input type="password" name="actual" autoComplete="current-password" required />
      </label>
      <label className="campo">
        Contraseña nueva
        <input type="password" name="nueva" autoComplete="new-password" required minLength={largoMinimo} />
      </label>
      <label className="campo">
        Repetí la contraseña nueva
        <input type="password" name="repetir" autoComplete="new-password" required minLength={largoMinimo} />
      </label>
      <p className="muted chico">Al menos {largoMinimo} caracteres, con letras y números, sin tu nombre de usuario.</p>
      {estado.error && <p className="aviso error" role="alert">{estado.error}</p>}
      <button className="boton primario" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
  );
}
