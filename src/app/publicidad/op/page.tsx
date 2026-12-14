import { requerirUsuario } from '@/lib/auth';
import { tienePermiso } from '@/lib/permisos';
import { Barra } from '@/components/Barra';
import { hoyArgentina } from '@/lib/suscripciones/estado';
import { datosNuevaOP } from '../datos';
import { FormularioOP } from './FormularioOP';

export default async function NuevaOP({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'op' });
  const q = await searchParams;
  const hoy = hoyArgentina();
  const datos = await datosNuevaOP(hoy);
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <FormularioOP datos={datos} hoy={hoy} sinTope={tienePermiso(yo.nivel, 'sintope')} clienteInicial={Number(q.cliente) || null} />
      </main>
    </>
  );
}
