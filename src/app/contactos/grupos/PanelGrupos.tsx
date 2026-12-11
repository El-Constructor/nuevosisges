'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { accionGrupos } from '../acciones';

type Grupo = { id: number; nombre: string; descripcion: string | null; fijo: boolean; contactos: number };

export function PanelGrupos({ grupos }: { grupos: Grupo[] }) {
  const [estado, accion, enviando] = useActionState(accionGrupos, {});
  return (
    <>
      {estado.error && <p className="aviso error" role="alert" style={{ marginBottom: 12 }}>{estado.error}</p>}
      {estado.ok && <p className="aviso ok" role="status" style={{ marginBottom: 12 }}>{estado.ok}</p>}
      <form action={accion} className="panel fila">
        <input type="hidden" name="op" value="crear" />
        <label className="campo" style={{ flex: 1 }}>Nuevo grupo<input type="text" name="nombre" required maxLength={60} /></label>
        <button className="boton primario" style={{ alignSelf: 'end' }} disabled={enviando}>Crear grupo</button>
      </form>
      <section className="panel">
        <div className="tabla">
          <table>
            <thead><tr><th>Grupo</th><th>Contactos</th><th>Renombrar o unir</th><th></th></tr></thead>
            <tbody>
              {grupos.map((g) => (
                <tr key={g.id}>
                  <td><b>{g.nombre}</b>{g.fijo && <><br /><span className="muted chico">{g.descripcion}</span></>}</td>
                  <td><Link href={`/contactos?filtro=g${g.id}`}>{g.contactos.toLocaleString('es-AR')}</Link></td>
                  <td>
                    {g.fijo ? <span className="muted chico">Lo usa el sistema</span> : (
                      <form action={accion} className="fila" style={{ gap: 6 }}>
                        <input type="hidden" name="op" value="renombrar" /><input type="hidden" name="id" value={g.id} />
                        <input type="text" name="nombre" defaultValue={g.nombre} required maxLength={60} aria-label={`Nuevo nombre para ${g.nombre}`} style={{ width: 220 }} />
                        <button className="boton chico" disabled={enviando}>Guardar</button>
                      </form>
                    )}
                  </td>
                  <td>
                    {!g.fijo && g.contactos === 0 && (
                      <form action={accion}>
                        <input type="hidden" name="op" value="eliminar" /><input type="hidden" name="id" value={g.id} />
                        <button className="boton chico" disabled={enviando}>Borrar</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
