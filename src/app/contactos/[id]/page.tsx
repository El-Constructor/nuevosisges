import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { motivoNoEliminar } from '@/lib/contactos/contactos';
import type { DetalleCambio } from '@/lib/cambios';
import { FichaContacto } from '../FichaContacto';
import { BotonEliminar } from './BotonEliminar';
import { aValores, contactoParaFicha, fechaHora, opcionesFicha } from '../datos';
import { estadoSuscripcion, ESTADOS, hoyArgentina } from '@/lib/suscripciones/estado';

export default async function Contacto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const q = await searchParams;
  const [c, opciones, historial, noEliminar, suscripciones, ordenes] = await Promise.all([
    contactoParaFicha(id),
    opcionesFicha(),
    db.cambio.findMany({ where: { entidad: 'contacto', entidadId: String(id) }, orderBy: { fecha: 'desc' }, take: 100, include: { usuario: { select: { login: true } } } }),
    motivoNoEliminar(id),
    db.suscripcion.findMany({ where: { contactoId: id }, include: { plan: true }, orderBy: { vencimiento: 'desc' } }),
    db.ordenPublicidad.findMany({ where: { OR: [{ clienteId: id }, { agenciaId: id }] }, include: { avisos: { select: { precio: true } }, productor: { select: { nombre: true } } }, orderBy: { numero: 'desc' }, take: 50 }),
  ]);
  const hoy = hoyArgentina();
  if (!c) notFound();

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor" style={{ maxWidth: 980 }}>
        <p className="chico"><Link href="/contactos">← Contactos</Link></p>
        <div className="fila" style={{ margin: '6px 0 16px', justifyContent: 'space-between' }}>
          <h1>{c.razonSocial}</h1>
          <span className="muted chico">Código {c.codigo ?? '—'}{c.sisgesIdContacto ? ' · importado de SisGes' : ''}</span>
        </div>
        {q.nuevo && <p className="aviso ok" style={{ marginBottom: 12 }}>Contacto creado con el código {c.codigo}.</p>}
        <FichaContacto inicial={aValores(c)} productores={opciones.productores} grupos={opciones.grupos} id={c.id} />

        <section className="panel">
          <div className="fila chico muted" style={{ gap: 20 }}>
            <span><b>Alta:</b> {c.creadoPor?.login ?? (c.sisgesIdContacto ? 'SisGes' : '—')} · {fechaHora(c.creadoEn)}</span>
            <span><b>Última modificación:</b> {c.actualizadoPor?.login ?? '—'} · {fechaHora(c.actualizadoEn)}</span>
            {c.movimientosSisges > 0 && <span><b>Órdenes en SisGes:</b> {c.movimientosSisges}</span>}
          </div>
          <div style={{ marginTop: 12 }}>
            {noEliminar ? <p className="muted chico">{noEliminar}</p> : <BotonEliminar id={c.id} nombre={c.razonSocial} />}
          </div>
        </section>

        {(ordenes.length > 0 || c.roles.includes('PUBLICIDAD')) && (
          <section className="panel">
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <h2>Órdenes de publicidad</h2>
              {c.roles.includes('PUBLICIDAD') && c.activo && <Link className="boton" href={`/publicidad/op?cliente=${c.id}`}>Nueva OP para este cliente</Link>}
            </div>
            {ordenes.length === 0 ? <p className="muted chico" style={{ marginTop: 8 }}>Sin órdenes en el sistema nuevo.</p> : (
              <div className="tabla" style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>OP</th><th>Fecha</th><th>Rol</th><th>Productor</th><th className="n">Avisos</th><th className="n">Importe sin IVA</th><th></th></tr></thead>
                  <tbody>
                    {ordenes.map((o) => (
                      <tr key={o.id}>
                        <td><Link href={`/publicidad/op/${o.numero}`}>{o.numero}</Link></td>
                        <td>{o.fecha.toISOString().slice(0, 10).split('-').reverse().join('/')}</td>
                        <td className="chico">{o.clienteId === c.id ? 'Anunciante' : 'Agencia'}</td>
                        <td className="chico">{o.productor.nombre}</td>
                        <td className="n">{o.avisos.length}</td>
                        <td className="n">$ {o.avisos.reduce((s, a) => s + Number(a.precio), 0).toLocaleString('es-AR')}</td>
                        <td>{o.anulada && <span className="pill mal">Anulada</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {suscripciones.length > 0 && (
          <section className="panel">
            <h2>Suscripciones</h2>
            <div className="tabla" style={{ marginTop: 12 }}>
              <table>
                <thead><tr><th>Plan</th><th>Pago</th><th>Desde</th><th>Vence</th><th>Estado</th></tr></thead>
                <tbody>
                  {suscripciones.map((s) => (
                    <tr key={s.id}>
                      <td>{s.plan.nombre}{s.observaciones && <><br /><span className="chico" style={{ color: 'var(--warn)' }}>{s.observaciones}</span></>}</td>
                      <td className="chico">{s.modalidad === 'DEBITO' ? 'Débito' : 'Transferencia'}</td>
                      <td className="chico">{s.desde ? s.desde.toISOString().slice(0, 10).split('-').reverse().join('/') : '—'}</td>
                      <td>{s.vencimiento.toISOString().slice(0, 10).split('-').reverse().join('/')}</td>
                      <td>{ESTADOS.find((e) => e.valor === estadoSuscripcion(s, hoy))?.nombre}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="chico" style={{ marginTop: 8 }}><Link href="/suscripciones">Ver todas las suscripciones</Link></p>
          </section>
        )}

        <section className="panel">
          <h2>Historial de cambios</h2>
          <div className="tabla historial" style={{ marginTop: 12 }}>
            <table>
              <thead><tr><th>Cuándo</th><th>Quién</th><th>Dato</th><th>Antes</th><th>Ahora</th></tr></thead>
              <tbody>
                {historial.flatMap((h) =>
                  (h.detalle as DetalleCambio[]).map((d, i) => (
                    <tr key={`${h.id}-${i}`}>
                      <td className="chico">{fechaHora(h.fecha)}</td>
                      <td>{h.usuario?.login ?? 'sistema'}</td>
                      <td>{d.campo}</td>
                      <td className="muted">{d.antes ?? '—'}</td>
                      <td>{d.despues ?? '—'}</td>
                    </tr>
                  )),
                )}
                {historial.length === 0 && <tr><td colSpan={5} className="muted">Sin cambios registrados.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        {/* Etapa 2 en adelante: órdenes de publicidad, suscripciones y cuenta del cliente. */}
      </main>
    </>
  );
}
