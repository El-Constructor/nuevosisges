import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { Barra } from '@/components/Barra';
import { PanelProductores } from './PanelProductores';

export default async function Productores() {
  const yo = await requerirUsuario({ seccion: 'productores' });
  const productores = await db.productor.findMany({ orderBy: [{ activo: 'desc' }, { nombre: 'asc' }], include: { _count: { select: { ordenes: true, suscripciones: true } } } });
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1>Productores</h1>
        <p className="muted chico" style={{ margin: '4px 0 16px' }}>Quién cierra cada venta y qué comisión le corresponde. Solo los que venden publicidad aparecen en las OP. Un productor que se va se desactiva: deja de aparecer en las OP nuevas y conserva su historial. El tope de descuento es 15 % para todos, salvo Gerencia.</p>
        <PanelProductores productores={productores.map((p) => ({ id: p.id, nombre: p.nombre, generaComision: p.generaComision, vendePublicidad: p.vendePublicidad, vendeSuscripciones: p.vendeSuscripciones, porcentaje: Number(p.porcentaje), suscVenta: Number(p.suscVenta), suscCobranza: Number(p.suscCobranza), suscDebito: Number(p.suscDebito), activo: p.activo, ordenes: p._count.ordenes, suscripciones: p._count.suscripciones }))} />
      </main>
    </>
  );
}
