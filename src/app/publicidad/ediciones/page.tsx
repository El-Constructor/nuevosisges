import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { hoyArgentina } from '@/lib/suscripciones/estado';
import { PanelEdiciones } from './PanelEdiciones';

export default async function Ediciones({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'edicion' });
  const q = await searchParams;
  const hoy = hoyArgentina();
  const verPasadas = q.pasadas === '1';
  const [ediciones, feriados] = await Promise.all([
    db.edicion.findMany({ where: verPasadas ? {} : { fecha: { gte: new Date(`${hoy}T00:00:00Z`) } }, orderBy: { fecha: 'asc' }, include: { _count: { select: { avisos: true } } } }),
    db.feriado.findMany({ orderBy: { fecha: 'asc' } }),
  ]);
  const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <p className="chico"><Link href="/publicidad/edicion">← Planilla de edición</Link></p>
        <div className="fila" style={{ justifyContent: 'space-between', margin: '6px 0 4px' }}>
          <h1>Ediciones y fechas</h1>
          <Link className="boton" href={verPasadas ? '/publicidad/ediciones' : '/publicidad/ediciones?pasadas=1'}>{verPasadas ? 'Solo próximas' : 'Ver también las pasadas'}</Link>
        </div>
        <p className="muted chico" style={{ marginBottom: 16 }}>Fecha de aparición, cierre, armado y páginas de cada edición. Las especiales quedan «a confirmar» hasta que se defina el día. Las fechas que caen en feriado se mantienen y se marcan.</p>
        <PanelEdiciones
          ediciones={ediciones.map((e) => ({ id: e.id, producto: e.producto, tipo: e.tipo, nombre: e.nombre, anio: e.anio, numero: e.numero, fecha: iso(e.fecha), fechaAConfirmar: e.fechaAConfirmar, cierre: iso(e.cierre), armadoDesde: iso(e.armadoDesde), armadoHasta: iso(e.armadoHasta), paginasConPublicidad: e.paginasConPublicidad, paginasSinPublicidad: e.paginasSinPublicidad, avisos: e._count.avisos }))}
          feriados={feriados.map((f) => ({ fecha: iso(f.fecha), nombre: f.nombre ?? '' }))}
        />
      </main>
    </>
  );
}
