'use client';
import { useActionState } from 'react';
import { accionNivel, type EstadoNiveles } from './acciones';

type Opcion = { clave: string; nombre: string; grupo?: string };

export function FormNivel({ nivel, secciones, permisos }: { nivel: { id: number; nombre: string; secciones: string[]; permisos: string[]; usuarios: number }; secciones: Opcion[]; permisos: Opcion[] }) {
  const [estado, accion, enviando] = useActionState<EstadoNiveles, FormData>(accionNivel, {});
  return (
    <form action={accion} className="panel">
      <input type="hidden" name="id" value={nivel.id} />
      <input type="hidden" name="nombre" value={nivel.nombre} />
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h2>{nivel.nombre}</h2>
        <span className="muted chico">{nivel.usuarios} {nivel.usuarios === 1 ? 'usuario' : 'usuarios'}</span>
      </div>
      <fieldset className="checks">
        <legend className="grupo">Secciones que ve</legend>
        {secciones.map((s) => (
          <label key={s.clave}><input type="checkbox" name="secciones" value={s.clave} defaultChecked={nivel.secciones.includes(s.clave)} /> {s.nombre} <span className="muted chico">({s.grupo})</span></label>
        ))}
      </fieldset>
      <fieldset className="checks">
        <legend className="grupo">Permisos especiales</legend>
        {permisos.map((p) => (
          <label key={p.clave}><input type="checkbox" name="permisos" value={p.clave} defaultChecked={nivel.permisos.includes(p.clave)} /> {p.nombre}</label>
        ))}
      </fieldset>
      <div className="fila" style={{ marginTop: 12 }}>
        <button className="boton primario" disabled={enviando}>Guardar {nivel.nombre}</button>
        {estado.error && <span className="aviso error" role="alert">{estado.error}</span>}
        {estado.aviso && <span className="aviso ok">{estado.aviso}</span>}
      </div>
    </form>
  );
}
