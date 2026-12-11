'use client';
import { useActionState } from 'react';
import { accionUsuarios, type EstadoUsuarios } from './acciones';

type Usuario = { id: number; login: string; nombre: string; activo: boolean; nivelId: number; debeCambiarClave: boolean };
type Nivel = { id: number; nombre: string };

export function PanelUsuarios({ usuarios, niveles, yo }: { usuarios: Usuario[]; niveles: Nivel[]; yo: number }) {
  const [estado, accion, enviando] = useActionState<EstadoUsuarios, FormData>(accionUsuarios, {});
  return (
    <>
      {estado.error && <p className="aviso error" role="alert">{estado.error}</p>}
      {estado.aviso && <p className="aviso ok">{estado.aviso}</p>}
      {estado.clave && (
        <p className="aviso info" role="status">
          Contraseña provisoria de <b>{estado.clave.login}</b>: <code style={{ fontSize: '1.05rem' }}>{estado.clave.clave}</code>.
          Se muestra una sola vez: pasásela a la persona en mano. Al ingresar, el sistema le pide elegir una propia.
        </p>
      )}
      <section className="panel">
        <h2>Usuarios</h2>
        <div className="tabla" style={{ marginTop: 12 }}>
          <table>
            <thead><tr><th>Usuario</th><th>Nombre</th><th>Nivel</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.login}</b></td>
                  <td>{u.nombre}{u.debeCambiarClave && <span className="pill" style={{ marginLeft: 6 }}>clave provisoria</span>}</td>
                  <td>
                    <form action={accion} className="fila">
                      <input type="hidden" name="op" value="nivel" /><input type="hidden" name="id" value={u.id} />
                      <select name="nivelId" defaultValue={u.nivelId} aria-label={`Nivel de ${u.login}`}>
                        {niveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
                      </select>
                      <button className="boton chico" disabled={enviando}>Guardar</button>
                    </form>
                  </td>
                  <td><span className={`pill ${u.activo ? 'ok' : 'mal'}`}>{u.activo ? 'Activo' : 'Inactivo'}</span></td>
                  <td>
                    <div className="fila">
                      {u.id !== yo && (
                        <form action={accion}>
                          <input type="hidden" name="op" value="activo" /><input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="activo" value={String(!u.activo)} />
                          <button className="boton chico" disabled={enviando}>{u.activo ? 'Desactivar' : 'Activar'}</button>
                        </form>
                      )}
                      <form action={accion}>
                        <input type="hidden" name="op" value="blanquear" /><input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="login" value={u.login} />
                        <button className="boton chico" disabled={enviando}>Nueva clave provisoria</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>Nuevo usuario</h2>
        <form action={accion} style={{ marginTop: 12 }} key={JSON.stringify(estado.alta ?? {})}>
          <input type="hidden" name="op" value="alta" />
          <div className="campos">
            <label className="campo">Usuario<input type="text" name="login" required maxLength={20} autoCapitalize="characters" defaultValue={estado.alta?.login} /></label>
            <label className="campo">Nombre<input type="text" name="nombre" required maxLength={80} defaultValue={estado.alta?.nombre} /></label>
            <label className="campo">Nivel
              <select name="nivelId" required defaultValue={estado.alta?.nivelId ?? ''}>
                <option value="" disabled>Elegí un nivel</option>
                {niveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
              </select>
            </label>
          </div>
          <button className="boton primario" style={{ marginTop: 12 }} disabled={enviando}>Crear usuario</button>
        </form>
      </section>
    </>
  );
}
