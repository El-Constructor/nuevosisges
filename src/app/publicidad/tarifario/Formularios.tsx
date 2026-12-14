'use client';
import { useActionState } from 'react';
import { accionTarifario } from '../acciones';

export function FormVersion({ listaId, nombre, hoy }: { listaId: number; nombre: string; hoy: string }) {
  const [estado, accion, enviando] = useActionState(accionTarifario, {});
  const enero = `${Number(hoy.slice(0, 4)) + 1}-01-01`;
  return (
    <form action={accion} className="panel">
      <h2>Nueva versión de precios</h2>
      <p className="chico muted" style={{ margin: '6px 0 10px' }}>Aplica un aumento a toda la lista {nombre} desde la fecha que elijas, partiendo de la versión vigente a esa fecha. Los precios se redondean a $ 1.000. Después se puede corregir medida por medida.</p>
      <input type="hidden" name="op" value="version" />
      <input type="hidden" name="listaId" value={listaId} />
      <div className="campos" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="campo">Aumento %<input type="number" name="porcentaje" step="0.5" defaultValue={15} required /></label>
        <label className="campo">Desde<input type="date" name="desde" min={hoy} defaultValue={enero} required /></label>
      </div>
      <button className="boton primario ancho" style={{ marginTop: 12 }} disabled={enviando}>Crear versión</button>
      {estado.error && <p className="aviso error" style={{ marginTop: 8 }}>{estado.error}</p>}
      {estado.ok && <p className="aviso ok" style={{ marginTop: 8 }}>{estado.ok}</p>}
    </form>
  );
}

export function CeldaPrecio({ versionId, medidaId, precio, precioImpar, dobles }: { versionId: number; medidaId: number; precio: number | null; precioImpar: number | null; dobles: boolean }) {
  const [estado, accion, enviando] = useActionState(accionTarifario, {});
  return (
    <form action={accion} className="fila" style={{ gap: 4, justifyContent: 'flex-end' }}>
      <input type="hidden" name="op" value="precio" />
      <input type="hidden" name="versionId" value={versionId} />
      <input type="hidden" name="medidaId" value={medidaId} />
      <input type="number" name="precio" defaultValue={precio ?? ''} placeholder="A consultar" min={0} step={1000} style={{ width: 120 }} aria-label={dobles && precioImpar != null ? 'Precio página par' : 'Precio'} />
      {dobles && precioImpar != null ? <input type="number" name="precioImpar" defaultValue={precioImpar} min={0} step={1000} style={{ width: 120 }} aria-label="Precio página impar" /> : <input type="hidden" name="precioImpar" value="" />}
      <button className="boton chico" disabled={enviando}>{estado.ok ? '✓' : 'Guardar'}</button>
      {estado.error && <span className="aviso error chico">{estado.error}</span>}
    </form>
  );
}

export function BorrarVersion({ versionId }: { versionId: number }) {
  const [estado, accion, enviando] = useActionState(accionTarifario, {});
  return (
    <form action={accion} style={{ marginTop: 10 }}>
      <input type="hidden" name="op" value="borrar" />
      <input type="hidden" name="versionId" value={versionId} />
      <button className="boton chico" disabled={enviando}>Borrar esta versión</button>
      {estado.error && <span className="aviso error chico">{estado.error}</span>}
    </form>
  );
}
