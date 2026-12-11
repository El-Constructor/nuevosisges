import { requerirUsuario } from '@/lib/auth';
import { FormularioClave } from './Formulario';
import { LARGO_MINIMO } from '@/lib/clave';

export default async function CambiarClave() {
  const usuario = await requerirUsuario({ permitirClaveProvisoria: true });
  return (
    <main className="centrado">
      <FormularioClave provisoria={usuario.debeCambiarClave} largoMinimo={LARGO_MINIMO} />
    </main>
  );
}
