import Link from 'next/link';
import Image from 'next/image';
import { requerirUsuario } from '@/lib/auth';
import { SECCIONES, puedeVer } from '@/lib/permisos';
import { Barra } from '@/components/Barra';

/** Secciones ya construidas. El resto se muestra como "próximamente" hasta su etapa. */
const DISPONIBLES = new Set<string>(['utilidades', 'contactos', 'suscripciones', 'op', 'edicion', 'tarifario', 'productores']);

export default async function Inicio({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const usuario = await requerirUsuario();
  const q = await searchParams;
  const visibles = SECCIONES.filter((s) => puedeVer(usuario.nivel, s.clave));
  const grupos = [...new Set(visibles.map((s) => s.grupo))];
  return (
    <>
      <Barra usuario={usuario} />
      <main className="contenedor" style={{ maxWidth: 880 }}>
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <Image src="/logo-elco.png" alt="Elco Editores" width={122} height={130} style={{ borderRadius: 4 }} priority />
          <h1 style={{ marginTop: 14 }}>Sistema de gestión</h1>
          <p className="muted chico">El Constructor · Área Urbana</p>
        </div>
        {q['sin-permiso'] && <p className="aviso error">Tu nivel de usuario no tiene acceso a esa sección.</p>}
        {q['clave-cambiada'] && <p className="aviso ok">Contraseña guardada.</p>}
        {grupos.map((g) => (
          <section key={g}>
            <p className="grupo">{g}</p>
            <div className="menu">
              {visibles.filter((s) => s.grupo === g).map((s) =>
                DISPONIBLES.has(s.clave) ? (
                  <Link key={s.clave} href={s.ruta} className="tarjeta"><b>{s.nombre}</b><span>{s.descripcion}</span></Link>
                ) : (
                  <div key={s.clave} className="tarjeta pronto" aria-disabled="true"><b>{s.nombre}</b><span>Próximamente · {s.descripcion}</span></div>
                ),
              )}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
