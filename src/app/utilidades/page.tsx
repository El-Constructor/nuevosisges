import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { tienePermiso } from '@/lib/permisos';
import { Barra } from '@/components/Barra';

export default async function Utilidades() {
  const usuario = await requerirUsuario({ seccion: 'utilidades' });
  const admin = tienePermiso(usuario.nivel, 'usuarios');
  return (
    <>
      <Barra usuario={usuario} />
      <main className="contenedor">
        <h1>Utilidades</h1>
        <div className="menu" style={{ marginTop: 16 }}>
          {admin && <Link className="tarjeta" href="/utilidades/usuarios"><b>Usuarios</b><span>Altas, niveles, activos e historial</span></Link>}
          {admin && <Link className="tarjeta" href="/utilidades/niveles"><b>Niveles</b><span>Qué ve y qué puede hacer cada nivel</span></Link>}
          <Link className="tarjeta" href="/utilidades/control-horario"><b>Control horario</b><span>Ingresos y salidas del sistema</span></Link>
          <div className="tarjeta pronto"><b>Expedición</b><span>Próximamente · listados y etiquetas por edición</span></div>
          <div className="tarjeta pronto"><b>Impresión de etiquetas</b><span>Próximamente · hoja de 18 etiquetas de 105 × 33 mm</span></div>
        </div>
      </main>
    </>
  );
}
