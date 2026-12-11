import Link from 'next/link';
import Image from 'next/image';

export function Barra({ usuario }: { usuario: { nombre: string; login: string; nivel: { nombre: string } } }) {
  return (
    <header className="barra">
      <div className="contenedor">
        <Link href="/" aria-label="Elco Editores, ir al inicio">
          <Image className="logo-h" src="/logo-elco-horizontal.jpg" alt="ELCO Editores" width={176} height={28} priority />
        </Link>
        <span className="muted chico">Sistema de gestión</span>
        <div className="usuario">
          <span>
            <b>{usuario.login}</b> · {usuario.nivel.nombre}
          </span>
          <Link href="/cambiar-clave" className="chico">Cambiar contraseña</Link>
          <form action="/salir" method="post">
            <button className="boton chico" type="submit">Salir</button>
          </form>
        </div>
      </div>
    </header>
  );
}
