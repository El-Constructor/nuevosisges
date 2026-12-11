import Link from 'next/link';
import { requerirUsuario } from '@/lib/auth';
import { Barra } from '@/components/Barra';
import { listarGrupos } from '@/lib/contactos/grupos';
import { PanelGrupos } from './PanelGrupos';

export default async function Grupos() {
  const yo = await requerirUsuario({ seccion: 'contactos' });
  const grupos = await listarGrupos();
  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor" style={{ maxWidth: 900 }}>
        <p className="chico"><Link href="/contactos">← Contactos</Link></p>
        <h1 style={{ margin: '6px 0 4px' }}>Grupos</h1>
        <p className="muted chico" style={{ marginBottom: 16 }}>Los grupos reemplazan a las «actividades» de SisGes y sirven para filtrar y, desde la etapa de expedición, para imprimir etiquetas. Para unir dos grupos repetidos, renombrá uno con el nombre exacto del otro.</p>
        <PanelGrupos grupos={grupos} />
      </main>
    </>
  );
}
