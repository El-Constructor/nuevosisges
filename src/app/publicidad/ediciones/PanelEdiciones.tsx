'use client';
import { useActionState, useState } from 'react';
import { accionEdicion } from '../acciones';

type Ed = { id: number; producto: string; tipo: string; nombre: string; anio: number | null; numero: number | null; fecha: string; fechaAConfirmar: boolean; cierre: string; armadoDesde: string; armadoHasta: string; paginasConPublicidad: number; paginasSinPublicidad: number; avisos: number };
const TIPO: Record<string, string> = { QUINCENAL: 'Quincenal', ESPECIAL: 'Especial', AREA_URBANA: 'Área Urbana' };
const fecha = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—');

export function PanelEdiciones({ ediciones, feriados }: { ediciones: Ed[]; feriados: { fecha: string; nombre: string }[] }) {
  const [estado, accion, enviando] = useActionState(accionEdicion, {});
  const [editando, setEditando] = useState<number | 'nueva' | null>(null);
  const esFeriado = (d: string) => feriados.find((f) => f.fecha === d);
  const marca = (d: string) => { const f = esFeriado(d); return f ? <span className="pill alerta" title={f.nombre}>feriado</span> : null; };

  return (
    <>
      {estado.error && <p className="aviso error" role="alert" style={{ marginBottom: 12 }}>{estado.error}</p>}
      {estado.ok && <p className="aviso ok" role="status" style={{ marginBottom: 12 }}>{estado.ok}</p>}
      <section className="panel">
        <div className="fila" style={{ justifyContent: 'space-between' }}>
          <h2>Ediciones</h2>
          <button type="button" className="boton primario" onClick={() => setEditando('nueva')}>Nueva edición</button>
        </div>
        {editando === 'nueva' && <FormEdicion accion={accion} enviando={enviando} cerrar={() => setEditando(null)} />}
        <div className="tabla" style={{ marginTop: 12 }}>
          <table>
            <thead><tr><th>Aparición</th><th>Edición</th><th>Tipo</th><th>N.º</th><th>Cierre</th><th>Armado</th><th className="n">Págs. con / sin publ.</th><th className="n">Avisos</th><th></th></tr></thead>
            <tbody>
              {ediciones.map((e) => (
                editando === e.id ? (
                  <tr key={e.id}><td colSpan={9}><FormEdicion e={e} accion={accion} enviando={enviando} cerrar={() => setEditando(null)} /></td></tr>
                ) : (
                  <tr key={e.id}>
                    <td><b>{fecha(e.fecha)}</b> {e.fechaAConfirmar && <span className="pill alerta">a confirmar</span>} {marca(e.fecha)}</td>
                    <td>{e.nombre}</td>
                    <td className="chico">{TIPO[e.tipo]}</td>
                    <td className="chico">{e.numero ?? '—'}</td>
                    <td className="chico">{fecha(e.cierre)} {marca(e.cierre)}</td>
                    <td className="chico">{e.armadoDesde ? `${fecha(e.armadoDesde).slice(0, 5)}${e.armadoHasta && e.armadoHasta !== e.armadoDesde ? `–${fecha(e.armadoHasta).slice(0, 5)}` : ''}` : '—'}</td>
                    <td className="n">{e.paginasConPublicidad} / {e.paginasSinPublicidad}</td>
                    <td className="n">{e.avisos}</td>
                    <td><button type="button" className="boton chico" onClick={() => setEditando(e.id)}>Modificar</button></td>
                  </tr>
                )
              ))}
              {ediciones.length === 0 && <tr><td colSpan={9} className="muted">No hay ediciones.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>Feriados</h2>
        <p className="chico" style={{ marginTop: 8 }}>{feriados.map((f) => `${fecha(f.fecha).slice(0, 5)} ${f.nombre}`).join(' · ') || 'Sin feriados cargados.'}</p>
      </section>
    </>
  );
}

function FormEdicion({ e, accion, enviando, cerrar }: { e?: Ed; accion: (f: FormData) => void; enviando: boolean; cerrar: () => void }) {
  const [producto, setProducto] = useState(e?.producto ?? 'EL_CONSTRUCTOR');
  return (
    <form action={accion} className="panel" style={{ background: 'var(--surface-2)', marginTop: 12 }}>
      <input type="hidden" name="op" value={e ? 'modificar' : 'crear'} />
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="campos">
        <label className="campo">Producto
          <select name="producto" value={producto} onChange={(x) => setProducto(x.target.value)} disabled={!!e?.avisos}>
            <option value="EL_CONSTRUCTOR">El Constructor</option><option value="AREA_URBANA">Área Urbana</option>
          </select>
          {!!e?.avisos && <input type="hidden" name="producto" value={producto} />}
        </label>
        <label className="campo">Tipo
          <select name="tipo" defaultValue={e?.tipo ?? (producto === 'AREA_URBANA' ? 'AREA_URBANA' : 'QUINCENAL')} key={producto}>
            {producto === 'AREA_URBANA' ? <option value="AREA_URBANA">Área Urbana</option> : <><option value="QUINCENAL">Quincenal</option><option value="ESPECIAL">Especial</option></>}
          </select>
        </label>
        <label className="campo ancho">Nombre<input type="text" name="nombre" required maxLength={150} defaultValue={e?.nombre} /></label>
        <label className="campo">Aparición<input type="date" name="fecha" required defaultValue={e?.fecha} /></label>
        <label className="fila chico" style={{ gap: 6, alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" name="fechaAConfirmar" defaultChecked={e?.fechaAConfirmar} /> Fecha a confirmar</label>
        <label className="campo">Cierre<input type="date" name="cierre" defaultValue={e?.cierre} /></label>
        <label className="campo">Armado desde<input type="date" name="armadoDesde" defaultValue={e?.armadoDesde} /></label>
        <label className="campo">Armado hasta<input type="date" name="armadoHasta" defaultValue={e?.armadoHasta} /></label>
        <label className="campo">Año<input type="number" name="anio" min={1} max={999} defaultValue={e?.anio ?? ''} /></label>
        <label className="campo">Número<input type="number" name="numero" min={1} defaultValue={e?.numero ?? ''} /></label>
        <label className="campo">Páginas con publicidad<input type="number" name="paginasConPublicidad" min={1} required defaultValue={e?.paginasConPublicidad ?? 36} /></label>
        <label className="campo">Páginas sin publicidad<input type="number" name="paginasSinPublicidad" min={0} defaultValue={e?.paginasSinPublicidad ?? 4} /></label>
      </div>
      <div className="fila" style={{ marginTop: 12 }}>
        <button className="boton primario" disabled={enviando}>{e ? 'Guardar' : 'Crear edición'}</button>
        <button type="button" className="boton" onClick={cerrar}>Cancelar</button>
        {e && e.avisos === 0 && <button className="boton" name="op" value="borrar" disabled={enviando} formNoValidate>Borrar edición</button>}
      </div>
    </form>
  );
}
