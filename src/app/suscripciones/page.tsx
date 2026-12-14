import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { Barra } from '@/components/Barra';
import { listarSuscripciones } from '@/lib/suscripciones/suscripciones';
import { ESTADOS, hoyArgentina, type Estado } from '@/lib/suscripciones/estado';
import { FORMAS_ENTREGA, nombreEntrega } from '@/lib/contactos/etiquetas';
import { BotonBaja } from './BotonBaja';

const fecha = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/');
const CLASE: Record<Estado, string> = { VIGENTE: 'ok', POR_VENCER: 'alerta', EN_GRACIA: 'alerta', PARA_DAR_DE_BAJA: 'mal', BAJA: '' };

export default async function Suscripciones({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'suscripciones' });
  const q = await searchParams;
  const estado = (ESTADOS.some((e) => e.valor === q.estado) ? q.estado : 'ACTIVAS') as Estado | 'ACTIVAS';
  const modalidad = q.modalidad === 'DEBITO' || q.modalidad === 'TRANSFERENCIA' ? q.modalidad : undefined;
  const entrega = FORMAS_ENTREGA.some((f) => f.valor === q.entrega) ? q.entrega : undefined;
  const { filas, resumen } = await listarSuscripciones({ estado, modalidad, entrega, q: q.q });
  const enlace = (e: string) => `/suscripciones?${new URLSearchParams({ estado: e, ...(modalidad ? { modalidad } : {}), ...(entrega ? { entrega } : {}), ...(q.q ? { q: q.q } : {}) })}`;
  const ayuda = ESTADOS.find((e) => e.valor === estado)?.ayuda;

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1>Suscripciones</h1>
        <p className="muted chico" style={{ marginBottom: 16 }}>Hoy: {hoyArgentina().split('-').reverse().join('/')}. Al mes de vencida sin renovar, pasa a «para dar de baja»; la baja se confirma a mano.</p>

        <nav className="pestanas" aria-label="Estado">
          <Link href={enlace('ACTIVAS')} aria-current={estado === 'ACTIVAS' ? 'page' : undefined}>Activas <b>{resumen.VIGENTE + resumen.POR_VENCER + resumen.EN_GRACIA + resumen.PARA_DAR_DE_BAJA}</b></Link>
          {ESTADOS.map((e) => (
            <Link key={e.valor} href={enlace(e.valor)} aria-current={estado === e.valor ? 'page' : undefined}>{e.nombre} <b>{resumen[e.valor]}</b></Link>
          ))}
        </nav>

        <form className="panel campos" method="get">
          <input type="hidden" name="estado" value={estado} />
          <label className="campo">Buscar<input type="search" name="q" defaultValue={q.q} placeholder="Cliente" /></label>
          <label className="campo">Pago
            <select name="modalidad" defaultValue={modalidad ?? ''}>
              <option value="">Todos</option><option value="DEBITO">Débito (Mercado Pago)</option><option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </label>
          <label className="campo">Entrega
            <select name="entrega" defaultValue={entrega ?? ''}>
              <option value="">Todas</option>
              {FORMAS_ENTREGA.map((f) => <option key={f.valor} value={f.valor}>{f.nombre}</option>)}
            </select>
          </label>
          <button className="boton primario" style={{ alignSelf: 'end', justifySelf: 'start' }}>Filtrar</button>
        </form>

        <section className="panel">
          {ayuda && <p className="chico" style={{ marginBottom: 8 }}>{ayuda}</p>}
          <p className="chico muted" style={{ marginBottom: 8 }}>{filas.length} {filas.length === 1 ? 'suscripción' : 'suscripciones'}</p>
          {filas.length === 0 ? <p className="muted chico">No hay suscripciones con ese filtro.</p> : (
            <div className="tabla">
              <table>
                <thead><tr><th>Cliente</th><th>Plan</th><th>Pago</th><th>Vence</th><th>Entrega</th><th>Estado</th><th></th></tr></thead>
                <tbody>
                  {filas.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/contactos/${s.contacto.id}`}><b>{s.contacto.razonSocial}</b></Link>
                        <br /><span className="muted chico">{[s.contacto.localidad, s.contacto.provincia].filter(Boolean).join(', ') || '—'}</span>
                        {!s.contacto.documento && <> <span className="pill alerta">falta documento</span></>}
                        {s.observaciones && <><br /><span className="chico" style={{ color: 'var(--warn)' }}>{s.observaciones}</span></>}
                      </td>
                      <td className="chico">{s.plan.nombre}</td>
                      <td className="chico">{s.modalidad === 'DEBITO' ? 'Débito' : 'Transferencia'}</td>
                      <td>{fecha(s.vencimiento)}</td>
                      <td className="chico">{nombreEntrega(s.contacto.formaEntrega)}</td>
                      <td><span className={`pill ${CLASE[s.estado]}`}>{ESTADOS.find((e) => e.valor === s.estado)?.nombre}</span>{s.baja && <><br /><span className="muted chico">{fecha(s.baja)}{s.motivoBaja ? ` · ${s.motivoBaja}` : ''}</span></>}</td>
                      <td>{s.estado !== 'BAJA' && <BotonBaja id={s.id} nombre={s.contacto.razonSocial} />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
