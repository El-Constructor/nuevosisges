'use client';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { accionGuardarContacto, accionParecidos, type EstadoFicha, type Valores } from './acciones';
import type { ParecidoConFicha } from '@/lib/contactos/contactos';
import { errorDocumento, formatoDocumento, type Rol, type TipoDoc } from '@/lib/contactos/documento';
import { CONDICIONES_IVA, FORMAS_ENTREGA, ROLES, TIPOS_DOCUMENTO } from '@/lib/contactos/etiquetas';

type Opcion = { id: number; nombre: string };

const str = (v: Valores, k: string) => (typeof v[k] === 'string' ? (v[k] as string) : '');
const lista = (v: Valores, k: string) => (Array.isArray(v[k]) ? (v[k] as string[]) : []);

export function FichaContacto({ inicial, productores, grupos, id }: { inicial: Valores; productores: Opcion[]; grupos: (Opcion & { fijo: boolean })[]; id?: number }) {
  const [estado, accion, enviando] = useActionState<EstadoFicha, FormData>(accionGuardarContacto, {});
  // Si hubo error, se vuelve a mostrar lo que se había escrito.
  const valores = estado.error && estado.valores ? estado.valores : inicial;
  return <Formulario key={estado.intento ?? 0} valores={valores} estado={estado} accion={accion} enviando={enviando} productores={productores} grupos={grupos} id={id} />;
}

function Formulario({ valores, estado, accion, enviando, productores, grupos, id }: { valores: Valores; estado: EstadoFicha; accion: (f: FormData) => void; enviando: boolean; productores: Opcion[]; grupos: (Opcion & { fijo: boolean })[]; id?: number }) {
  const form = useRef<HTMLFormElement>(null);
  const [roles, setRoles] = useState<string[]>(lista(valores, 'roles'));
  const [gruposSel, setGruposSel] = useState<string[]>(lista(valores, 'grupos'));
  const [tipoDoc, setTipoDoc] = useState(str(valores, 'tipoDocumento') || 'CUIT');
  const [documento, setDocumento] = useState(str(valores, 'documento'));
  const [parecidos, setParecidos] = useState<ParecidoConFicha[]>(estado.parecidos ?? []);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inicialRef = useRef({ razonSocial: str(valores, 'razonSocial'), documento: str(valores, 'documento') });

  const errorDoc = documento || roles.length ? errorDocumento(tipoDoc as TipoDoc, documento, roles as Rol[]) : null;
  const camaras = grupos.find((g) => g.nombre === 'ACUERDOS CÁMARAS');

  function revisarDuplicados() {
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(async () => {
      if (!form.current) return;
      const f = new FormData(form.current);
      const datos = { razonSocial: String(f.get('razonSocial') ?? ''), documento: String(f.get('documento') ?? ''), email: String(f.get('email') ?? ''), emailFactura: String(f.get('emailFactura') ?? ''), telefono: String(f.get('telefono') ?? '') };
      // En una ficha existente solo se revisa si cambió el nombre o el documento.
      if (id && datos.razonSocial === inicialRef.current.razonSocial && datos.documento.replace(/\D/g, '') === inicialRef.current.documento.replace(/\D/g, '')) return setParecidos([]);
      setParecidos(await accionParecidos({ ...datos, id }));
    }, 350);
  }
  useEffect(() => () => clearTimeout(temporizador.current), []);

  const hayDuplicadoSeguro = parecidos.some((p) => p.seguro);
  const alternar = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <form ref={form} action={accion} className="panel" onInput={(e) => ['razonSocial', 'documento', 'email', 'emailFactura', 'telefono'].includes((e.target as HTMLInputElement).name) && revisarDuplicados()}>
      {id && <input type="hidden" name="id" value={id} />}
      <div className="fila" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <h2>{id ? 'Datos de la ficha' : 'Datos del contacto'}</h2>
        <label className="fila chico" style={{ gap: 6 }}><input type="checkbox" name="activo" defaultChecked={valores.activo !== 'off' && valores.activo !== 'false'} /> Activo</label>
      </div>

      <div className="campos">
        <label className="campo ancho">Razón social o nombre<input type="text" name="razonSocial" required maxLength={150} defaultValue={str(valores, 'razonSocial')} autoFocus={!id} /></label>
        <label className="campo">Código<input type="text" name="codigo" maxLength={10} defaultValue={str(valores, 'codigo')} placeholder={id ? '' : 'Se asigna solo'} /></label>
        <label className="campo">Documento
          <select name="tipoDocumento" value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value)}>
            {TIPOS_DOCUMENTO.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="campo">Número
          <input type="text" name="documento" inputMode="numeric" maxLength={20} value={documento} onChange={(e) => setDocumento(e.target.value)} onBlur={() => setDocumento(formatoDocumento(tipoDoc as TipoDoc, documento) || documento)} placeholder={tipoDoc === 'DNI' ? '28.456.789' : '30-12345678-9'} aria-invalid={!!errorDoc} aria-describedby="error-doc" />
          {errorDoc && <span id="error-doc" className="error-campo">{errorDoc}</span>}
        </label>
        <label className="campo">Condición de IVA
          <select name="condicionIva" defaultValue={str(valores, 'condicionIva')}>
            <option value="">Sin cargar</option>
            {CONDICIONES_IVA.map((c) => <option key={c.valor} value={c.valor}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="campo">Productor
          <select name="productorId" defaultValue={str(valores, 'productorId')}>
            <option value="">Sin productor</option>
            {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <label className="campo ancho">Domicilio<input type="text" name="domicilio" maxLength={100} defaultValue={str(valores, 'domicilio')} /></label>
        <label className="campo">C.P.<input type="text" name="codigoPostal" maxLength={10} defaultValue={str(valores, 'codigoPostal')} /></label>
        <label className="campo">Localidad<input type="text" name="localidad" maxLength={70} defaultValue={str(valores, 'localidad')} /></label>
        <label className="campo">Provincia<input type="text" name="provincia" maxLength={40} defaultValue={str(valores, 'provincia')} /></label>
        <label className="campo">Teléfono<input type="text" name="telefono" maxLength={60} defaultValue={str(valores, 'telefono')} /></label>
        <label className="campo">Titular<input type="text" name="titular" maxLength={70} defaultValue={str(valores, 'titular')} /></label>
        <label className="campo">Prefijo<input type="text" name="prefijo" maxLength={30} defaultValue={str(valores, 'prefijo')} placeholder="Ing., Arq., Lic." /></label>
        <label className="campo">Cargo<input type="text" name="cargo" maxLength={50} defaultValue={str(valores, 'cargo')} /></label>
        <label className="campo">Mail<input type="text" name="email" inputMode="email" maxLength={255} defaultValue={str(valores, 'email')} /></label>
        <label className="campo">Mail para factura electrónica<input type="text" name="emailFactura" inputMode="email" maxLength={255} defaultValue={str(valores, 'emailFactura')} /></label>
        <label className="campo">Web<input type="text" name="web" maxLength={100} defaultValue={str(valores, 'web')} /></label>
        <label className="campo">Forma de entrega del diario
          <select name="formaEntrega" defaultValue={str(valores, 'formaEntrega') || 'CORREO'}>
            {FORMAS_ENTREGA.map((f) => <option key={f.valor} value={f.valor}>{f.nombre}</option>)}
          </select>
        </label>
        {camaras && gruposSel.includes(String(camaras.id)) ? (
          <label className="campo">Ejemplares por acuerdo<input type="number" name="ejemplares" min={1} max={500} defaultValue={str(valores, 'ejemplares') || '1'} /></label>
        ) : (
          <input type="hidden" name="ejemplares" value={str(valores, 'ejemplares') || '1'} />
        )}
        <label className="campo ancho">Observaciones<textarea name="observaciones" rows={2} maxLength={1000} defaultValue={str(valores, 'observaciones')} /></label>
      </div>

      <fieldset className="checks">
        <legend className="grupo">Tipo de cliente</legend>
        {ROLES.map((r) => (
          <label key={r.valor}><input type="checkbox" name="roles" value={r.valor} checked={roles.includes(r.valor)} onChange={() => setRoles(alternar(roles, r.valor))} /> {r.nombre}</label>
        ))}
      </fieldset>
      <fieldset className="checks">
        <legend className="grupo">Grupos</legend>
        {grupos.map((g) => (
          <label key={g.id}><input type="checkbox" name="grupos" value={g.id} checked={gruposSel.includes(String(g.id))} onChange={() => setGruposSel(alternar(gruposSel, String(g.id)))} /> {g.nombre}</label>
        ))}
        {grupos.length === 0 && <span className="muted chico">Todavía no hay grupos.</span>}
      </fieldset>
      <p className="muted chico" style={{ marginTop: 10 }}>Documento obligatorio: anunciantes y agencias, CUIT; suscriptores, CUIT, CUIL o DNI, aunque sean consumidores finales. Para prospectos y colaboradores es opcional.</p>

      {parecidos.length > 0 && <AvisoParecidos parecidos={parecidos} mensaje={estado.parecidos === parecidos ? estado.error : undefined} esAlta={!id} />}
      {estado.error && !(estado.parecidos?.length && estado.parecidos === parecidos) && <p className="aviso error" role="alert" style={{ marginTop: 12 }}>{estado.error}</p>}
      {estado.guardado && <p className="aviso ok" role="status" style={{ marginTop: 12 }}>Ficha guardada.</p>}
      {!id && parecidos.length > 0 && !hayDuplicadoSeguro && (documento.replace(/\D/g, '').length >= 7) && (
        <label className="fila chico" style={{ gap: 6, marginTop: 10 }}><input type="checkbox" name="confirmado" /> Lo revisé: es otra empresa o persona</label>
      )}

      <div className="fila" style={{ marginTop: 16 }}>
        <button className="boton primario" disabled={enviando || hayDuplicadoSeguro}>{enviando ? 'Guardando…' : id ? 'Guardar cambios' : 'Crear contacto'}</button>
        <Link href={id ? `/contactos/${id}` : '/contactos'} className="boton">Cancelar</Link>
      </div>
    </form>
  );
}

function AvisoParecidos({ parecidos, mensaje, esAlta }: { parecidos: ParecidoConFicha[]; mensaje?: string; esAlta: boolean }) {
  const seguro = parecidos.some((p) => p.seguro);
  return (
    <div className={`aviso ${seguro ? 'error' : 'alerta'}`} role="alert" style={{ marginTop: 12 }}>
      <b>{mensaje ?? (seguro ? 'ESTE CONTACTO YA EXISTE. No se puede continuar.' : 'Puede que este contacto ya exista.')}</b>
      {!mensaje && <span> {seguro ? 'Ya hay una ficha con el mismo documento o el mismo nombre: usá esa.' : esAlta ? 'Revisá las fichas parecidas antes de crear una nueva.' : ''}</span>}
      <ul className="lista-parecidos">
        {parecidos.map((p) => (
          <li key={p.id}>
            <Link href={`/contactos/${p.id}`} target="_blank"><b>{p.razonSocial}</b></Link>
            {' · '}{p.documento ? `${p.tipoDocumento ?? ''} ${formatoDocumento(p.tipoDocumento as TipoDoc, p.documento)}` : 'sin documento'}
            {p.localidad ? ` · ${p.localidad}` : ''} <span className="muted">({p.motivos.join(', ')})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
