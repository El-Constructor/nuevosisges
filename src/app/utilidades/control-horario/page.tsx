import { requerirUsuario } from '@/lib/auth';
import { db } from '@/lib/db';
import { tienePermiso } from '@/lib/permisos';
import { Barra } from '@/components/Barra';
import { armarJornadas, diaArgentina, formatoDuracion, rangoMes } from '@/lib/control-horario';

const hora = (d: Date | null) => (d ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' }) : '—');
const diaLargo = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });

export default async function ControlHorario({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirUsuario({ seccion: 'utilidades' });
  const q = await searchParams;
  const admin = tienePermiso(yo.nivel, 'usuarios');

  const hoy = diaArgentina(new Date());
  const mesPedido = /^\d{4}-\d{2}$/.test(q.mes ?? '') ? q.mes! : hoy.slice(0, 7);
  const [anio, mes] = mesPedido.split('-').map(Number);
  const { desde, hasta } = rangoMes(anio, mes);
  // Quien no administra usuarios ve solo sus propios ingresos.
  const login = admin ? (q.usuario || undefined) : yo.login;

  const [registros, usuarios] = await Promise.all([
    db.registroAcceso.findMany({ where: { fecha: { gte: desde, lt: hasta }, ...(login ? { login } : {}) }, orderBy: { fecha: 'asc' }, select: { login: true, accion: true, fecha: true } }),
    admin ? db.usuario.findMany({ orderBy: { login: 'asc' }, select: { login: true } }) : Promise.resolve([]),
  ]);
  const jornadas = armarJornadas(registros);
  const total = jornadas.reduce((s, j) => s + (j.minutos ?? 0), 0);

  return (
    <>
      <Barra usuario={yo} />
      <main className="contenedor">
        <h1>Control horario</h1>
        <p className="muted chico" style={{ marginBottom: 16 }}>Primer ingreso y última salida del sistema de cada día. Si alguien no tocó &quot;Salir&quot;, la salida queda vacía.</p>
        <form className="panel fila" method="get">
          <label className="campo">Mes<input type="month" name="mes" defaultValue={mesPedido} /></label>
          {admin && (
            <label className="campo">Usuario
              <select name="usuario" defaultValue={login ?? ''}>
                <option value="">Todos</option>
                {usuarios.map((u) => <option key={u.login} value={u.login}>{u.login}</option>)}
              </select>
            </label>
          )}
          <button className="boton primario" style={{ alignSelf: 'end' }}>Ver</button>
        </form>
        <section className="panel">
          <div className="tabla">
            <table>
              <thead><tr><th>Día</th><th>Usuario</th><th>Entrada</th><th>Salida</th><th>Tiempo</th><th>Ingresos</th><th>Intentos fallidos</th></tr></thead>
              <tbody>
                {jornadas.map((j) => (
                  <tr key={`${j.login}-${j.dia}`}>
                    <td>{diaLargo(j.dia)}</td>
                    <td><b>{j.login}</b></td>
                    <td>{hora(j.entrada)}</td>
                    <td>{hora(j.salida)}</td>
                    <td>{formatoDuracion(j.minutos)}</td>
                    <td>{j.ingresos}</td>
                    <td>{j.fallidos > 0 ? <span className="pill mal">{j.fallidos}</span> : 0}</td>
                  </tr>
                ))}
                {jornadas.length === 0 && <tr><td colSpan={7} className="muted">No hay registros en ese mes.</td></tr>}
              </tbody>
            </table>
          </div>
          {login && jornadas.length > 0 && <p className="chico" style={{ marginTop: 10 }}>Total del mes de {login}: <b>{formatoDuracion(total)}</b></p>}
        </section>
      </main>
    </>
  );
}
