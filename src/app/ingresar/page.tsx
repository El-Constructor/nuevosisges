'use client';
import Image from 'next/image';
import { useActionState } from 'react';
import { accionIngresar, type EstadoIngreso } from './acciones';

export default function Ingresar() {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(accionIngresar, {});
  return (
    <main className="centrado">
      <form action={accion} className="panel" style={{ width: 'min(380px, 100%)', display: 'grid', gap: 14 }}>
        <Image src="/logo-elco.png" alt="Elco Editores" width={103} height={110} style={{ margin: '0 auto', borderRadius: 4 }} priority />
        <h1 style={{ textAlign: 'center' }}>Sistema de gestión</h1>
        <label className="campo">
          Usuario
          <input type="text" name="login" autoComplete="username" autoCapitalize="characters" required autoFocus={!estado.login} defaultValue={estado.login} key={estado.login ?? ''} />
        </label>
        <label className="campo">
          Contraseña
          <input type="password" name="clave" autoComplete="current-password" required autoFocus={!!estado.login} key={`c-${estado.error ?? ''}-${estado.login ?? ''}`} />
        </label>
        {estado.error && <p className="aviso error" role="alert">{estado.error}</p>}
        <button className="boton primario" type="submit" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
    </main>
  );
}
