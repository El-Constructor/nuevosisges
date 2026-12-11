import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { PERMISOS, SECCIONES } from '@/lib/permisos';
import { Barra } from '@/components/Barra';
import { FormNivel } from './FormNivel';

export default async function Niveles() {
  const yo = await requerirUsuario({ seccion: 'utilidades', permiso: 'usuarios' });
  const niveles = await db.nivel.findMany({ orderBy: { id: 'asc' }, include: { _count: { select: { usuarios: { where: { activo: true } } } } } });
  const secciones = SECCIONES.map(({ clave, nombre, grupo }) => ({ clave, nombre, grupo }));
  const permisos = PERMISOS.map(({ clave, nombre }) => ({ clave, nombre }));
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1>Niveles de usuario</h1>
        <p className="muted chico" style={{ marginBottom: 16 }}>Cada usuario tiene un nivel. El nivel define qué secciones del menú ve y qué puede hacer. Los cambios quedan en el historial de Usuarios.</p>
        {niveles.map((n) => (
          <FormNivel key={n.id} nivel={{ id: n.id, nombre: n.nombre, secciones: n.secciones, permisos: n.permisos, usuarios: n._count.usuarios }} secciones={secciones} permisos={permisos} />
        ))}
      </main>
    </>
  );
}
