import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { Barra } from '@/components/Barra';
import { FichaContacto } from '../FichaContacto';
import { opcionesFicha } from '../datos';

export default async function NuevoContacto() {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const { productores, grupos } = await opcionesFicha();
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor" style={{ maxWidth: 980 }}>
        <p className="chico"><Link href="/contactos">← Contactos</Link></p>
        <h1 style={{ margin: '6px 0 16px' }}>Nuevo contacto</h1>
        <FichaContacto inicial={{ tipoDocumento: 'CUIT', formaEntrega: 'CORREO', ejemplares: '1', activo: 'on', roles: [], grupos: [] }} productores={productores} grupos={grupos} />
      </main>
    </>
  );
}
