'use client';
import { useActionState } from 'react';
import { accionProductor } from './acciones';

type P = { id: number; nombre: string; generaComision: boolean; vendePublicidad: boolean; vendeSuscripciones: boolean; porcentaje: number; suscVenta: number; suscCobranza: number; suscDebito: number; activo: boolean; ordenes: number; suscripciones: number };

export function PanelProductores({ productores }: { productores: P[] }) {
  const [estado, accion, enviando] = useActionState(accionProductor, {});
  return (
    <>
      {estado.error && <p className="aviso error" role="alert" style={{ marginBottom: 12 }}>{estado.error}</p>}
      {estado.ok && <p className="aviso ok" role="status" style={{ marginBottom: 12 }}>{estado.ok}</p>}
      <section className="panel">
        <div className="tabla">
          <div className="fila-productor encabezado" aria-hidden="true"><span>Nombre</span><span>Vende</span><span>Comisión</span><span className="n">Publicidad %</span><span className="n">Susc. venta %</span><span className="n">Susc. cobranza %</span><span className="n">Susc. débito %</span><span>Estado</span><span className="n">OP / susc.</span><span></span></div>
              {productores.map((p) => (
                    <form key={p.id} action={accion} className="fila-productor">
                      <input type="hidden" name="op" value="modificar" />
                      <input type="hidden" name="id" value={p.id} />
                      <input type="text" name="nombre" defaultValue={p.nombre} required maxLength={60} aria-label="Nombre" />
                      <span className="chico" style={{ display: 'grid', gap: 2 }}>
                        <label className="fila" style={{ gap: 6 }}><input type="checkbox" name="vendePublicidad" defaultChecked={p.vendePublicidad} /> Publicidad</label>
                        <label className="fila" style={{ gap: 6 }}><input type="checkbox" name="vendeSuscripciones" defaultChecked={p.vendeSuscripciones} /> Suscripciones</label>
                      </span>
                      <label className="fila chico" style={{ gap: 6 }}><input type="checkbox" name="generaComision" defaultChecked={p.generaComision} /> Sí</label>
                      <input type="number" name="porcentaje" defaultValue={p.porcentaje} min={0} max={50} step={0.5} aria-label={`Comisión de publicidad de ${p.nombre}`} />
                      <input type="number" name="suscVenta" defaultValue={p.suscVenta} min={0} max={50} step={0.5} aria-label={`Comisión de venta de suscripciones de ${p.nombre}`} />
                      <input type="number" name="suscCobranza" defaultValue={p.suscCobranza} min={0} max={50} step={0.5} aria-label={`Comisión de cobranza de suscripciones de ${p.nombre}`} />
                      <input type="number" name="suscDebito" defaultValue={p.suscDebito} min={0} max={50} step={0.5} aria-label={`Comisión de débito de ${p.nombre}`} />
                      <label className="fila chico" style={{ gap: 6 }}><input type="checkbox" name="activo" defaultChecked={p.activo} /> Activo</label>
                      <span className="chico muted n">{p.ordenes} / {p.suscripciones}</span>
                      <button className="boton chico" disabled={enviando}>Guardar</button>
                    </form>
              ))}
        </div>
        <p className="chico muted" style={{ marginTop: 8 }}>Publicidad: sobre lo cobrado en el mes. Las agencias cobran 15 % aparte. Suscripciones, sobre el precio final: por transferencia, venta y cobranza en cada renovación; por débito, el porcentaje de débito en cada cobro.</p>
      </section>
      <form action={accion} className="panel fila">
        <input type="hidden" name="op" value="crear" />
        <label className="campo" style={{ flex: 1 }}>Nuevo productor<input type="text" name="nombre" required maxLength={60} /></label>
        <button className="boton primario" style={{ alignSelf: 'end' }} disabled={enviando}>Agregar</button>
      </form>
    </>
  );
}
