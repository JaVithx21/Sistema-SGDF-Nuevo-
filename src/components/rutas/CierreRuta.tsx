'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { cerrarRuta } from '@/app/(dashboard)/rutas/actions';
import { describirDiferencia, KM_MAX, LITROS_MAX, NOTA_MAX_LENGTH, validarCierre } from '@/lib/rutas/validar-cierre';
import { formatearCLP } from '@/lib/rutas/validar-cobro';
import type { LiquidacionGuardada, RutaGuardada } from '@/types/planificador';

// Cierre de ruta (PBI-14): el jefe compara lo que trae el chofer con lo que
// registró el sistema. Se usa con key={ruta.id}: cada ruta parte limpia.

const ERROR_CONEXION = 'No se pudo cerrar la ruta. Revisa tu conexión e intenta de nuevo.';
const CAMPO = 'w-full bg-white border border-slate-300 rounded-lg py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-[#005088]';

const numero = (texto: string) => (texto.trim() === '' ? undefined : Number(texto));
const conUnidad = (n: number | null, unidad: string) =>
    n === null ? '—' : `${n.toLocaleString('es-CL', { maximumFractionDigits: 1 })} ${unidad}`;

function Comparacion({ titulo, plan, real }: { titulo: string; plan: string; real: string }) {
    return (
        <tr className="border-t border-slate-200">
            <th scope="row" className="py-1.5 text-left font-semibold text-slate-700">{titulo}</th>
            <td className="py-1.5 text-right text-slate-600">{plan}</td>
            <td className="py-1.5 text-right font-bold text-slate-900">{real}</td>
        </tr>
    );
}

function Resultado({ ruta, liquidacion: l }: { ruta: RutaGuardada; liquidacion: LiquidacionGuardada }) {
    const total = l.entregadas + l.noEntregadas;
    return (
        <div className="space-y-2 text-sm">
            <p className={`font-bold flex items-center gap-1.5 flex-wrap ${l.diferencia === 0 ? 'text-emerald-700' : 'text-amber-800'}`}>
                {l.diferencia === 0 ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
                {describirDiferencia(l.diferencia)}
                <span className="font-normal text-slate-600">
                    · recibido {formatearCLP(l.efectivoRecibido)} de {formatearCLP(l.efectivoRegistrado)} en efectivo
                </span>
            </p>
            {l.nota && <p className="text-slate-700">Observación: {l.nota}</p>}
            <table className="w-full text-xs">
                <thead>
                    <tr className="text-slate-600">
                        <th scope="col" className="text-left font-semibold pb-1">Comparación</th>
                        <th scope="col" className="text-right font-semibold pb-1">Planificado</th>
                        <th scope="col" className="text-right font-semibold pb-1">Real</th>
                    </tr>
                </thead>
                <tbody>
                    <Comparacion titulo="Distancia" plan={conUnidad(ruta.kmPlanificados, 'km')} real={conUnidad(l.kmReales, 'km')} />
                    <Comparacion titulo="Combustible" plan={conUnidad(ruta.litrosPlanificados, 'L')} real={conUnidad(l.litros, 'L')} />
                    <Comparacion
                        titulo="Costo de combustible"
                        plan={ruta.costoPlanificado === null ? '—' : formatearCLP(ruta.costoPlanificado)}
                        real={l.costoCombustible === null ? '—' : formatearCLP(l.costoCombustible)}
                    />
                    <Comparacion titulo="Entregas" plan={String(total)} real={String(l.entregadas)} />
                </tbody>
            </table>
            {l.ordenSeguidoPct !== null && (
                <p className="text-xs text-slate-700">
                    Orden planificado seguido en el <strong>{conUnidad(l.ordenSeguidoPct, '%')}</strong> de las paradas.
                </p>
            )}
        </div>
    );
}

export function CierreRuta({ ruta }: { ruta: RutaGuardada }) {
    const router = useRouter();
    const [efectivo, setEfectivo] = useState('');
    const [km, setKm] = useState('');
    const [litros, setLitros] = useState('');
    const [nota, setNota] = useState('');
    const [confirmando, setConfirmando] = useState(false);
    const [recienCerrada, setRecienCerrada] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [guardando, startCierre] = useTransition();

    const errorRef = useRef<HTMLParagraphElement>(null);
    const confirmarRef = useRef<HTMLDivElement>(null);
    const resultadoRef = useRef<HTMLParagraphElement>(null);

    const cerrada = ruta.liquidacion !== null;
    // El foco sigue al paso actual: quien usa teclado o lector de pantalla no se pierde
    useEffect(() => {
        if (error) errorRef.current?.focus();
    }, [error]);
    useEffect(() => {
        if (confirmando) confirmarRef.current?.focus();
    }, [confirmando]);
    useEffect(() => {
        if (recienCerrada && cerrada) resultadoRef.current?.focus();
    }, [recienCerrada, cerrada]);

    const registrado = ruta.resumenCobros.efectivo;
    const pendientes = ruta.paradas.filter((p) => p.estado === 'pendiente').length;
    const recibido = numero(efectivo);
    const diferencia = recibido === undefined || !Number.isFinite(recibido) ? null : recibido - registrado;

    const revisar = (e: FormEvent) => {
        e.preventDefault();
        setError(null);
        const validacion = validarCierre({
            efectivoRecibido: recibido,
            kmReales: numero(km),
            litros: numero(litros),
            nota,
            efectivoRegistrado: registrado,
        });
        if (!validacion.ok) return setError(validacion.error);
        setConfirmando(true);
    };

    const confirmar = () => {
        setError(null);
        startCierre(async () => {
            try {
                const res = await cerrarRuta({
                    rutaId: ruta.id,
                    efectivoRecibido: Number(efectivo),
                    kmReales: Number(km),
                    litros: Number(litros),
                    nota,
                });
                if (res.success) setRecienCerrada(true);
                else setError(res.error);
            } catch {
                // Sin conexión la acción no llega al servidor: nunca se muestra éxito
                setError(ERROR_CONEXION);
            }
            setConfirmando(false);
            router.refresh();
        });
    };

    return (
        <section className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-3 space-y-3" aria-labelledby={`cierre-${ruta.id}`}>
            <h4 id={`cierre-${ruta.id}`} className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Lock size={13} aria-hidden="true" /> {cerrada ? 'Ruta cerrada' : 'Cierre de la ruta'}
            </h4>

            {error && (
                <p
                    ref={errorRef}
                    tabIndex={-1}
                    role="alert"
                    className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 rounded-lg text-sm"
                >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" /> {error}
                </p>
            )}

            {ruta.liquidacion ? (
                <>
                    {recienCerrada && (
                        <p
                            ref={resultadoRef}
                            tabIndex={-1}
                            role="status"
                            className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-lg text-sm font-semibold"
                        >
                            Ruta #{ruta.id} cerrada y liquidada.
                        </p>
                    )}
                    <Resultado ruta={ruta} liquidacion={ruta.liquidacion} />
                </>
            ) : pendientes > 0 ? (
                <p className="text-sm text-slate-700">
                    {pendientes === 1 ? 'Queda 1 parada' : `Quedan ${pendientes} paradas`} sin marcar. La ruta se cierra cuando el chofer las registre todas.
                </p>
            ) : recienCerrada ? (
                <p role="status" className="text-sm text-slate-700">Ruta cerrada. Actualizando…</p>
            ) : (
                <form onSubmit={revisar} className="space-y-3" noValidate>
                    <p className="text-sm text-slate-700">
                        Efectivo registrado por el chofer: <strong>{formatearCLP(registrado)}</strong>
                    </p>
                    <fieldset disabled={confirmando || guardando} className="space-y-3">
                        <legend className="sr-only">Datos del cierre</legend>
                        <div className="grid sm:grid-cols-3 gap-3">
                            <label className="block space-y-1 text-xs font-semibold text-slate-700">
                                <span>Efectivo recibido ($)</span>
                                <input type="number" inputMode="numeric" min={0} step={1} required value={efectivo} onChange={(e) => setEfectivo(e.target.value)} className={CAMPO} />
                            </label>
                            <label className="block space-y-1 text-xs font-semibold text-slate-700">
                                <span>Kilómetros reales</span>
                                <input type="number" inputMode="decimal" min={0} max={KM_MAX} step="any" required value={km} onChange={(e) => setKm(e.target.value)} className={CAMPO} />
                            </label>
                            <label className="block space-y-1 text-xs font-semibold text-slate-700">
                                <span>Litros de combustible</span>
                                <input type="number" inputMode="decimal" min={0} max={LITROS_MAX} step="any" required value={litros} onChange={(e) => setLitros(e.target.value)} className={CAMPO} />
                            </label>
                        </div>
                        <p className={`text-sm font-bold ${diferencia ? 'text-amber-800' : 'text-emerald-700'}`} aria-live="polite">
                            {diferencia !== null && describirDiferencia(diferencia)}
                        </p>
                        <label className="block space-y-1 text-xs font-semibold text-slate-700">
                            <span>Observación {diferencia ? '(obligatoria: explica la diferencia)' : '(opcional)'}</span>
                            <textarea rows={2} maxLength={NOTA_MAX_LENGTH} value={nota} onChange={(e) => setNota(e.target.value)} className={CAMPO} />
                        </label>
                        {!confirmando && (
                            <button
                                type="submit"
                                className="w-full py-2.5 rounded-lg bg-[#005088] hover:bg-[#003d66] text-white text-sm font-bold focus:ring-2 focus:ring-offset-2 focus:ring-[#005088] outline-none"
                            >
                                Cerrar ruta
                            </button>
                        )}
                    </fieldset>
                    {confirmando && (
                        <div
                            ref={confirmarRef}
                            tabIndex={-1}
                            role="group"
                            aria-label="Confirmar el cierre"
                            className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2 outline-none focus:ring-2 focus:ring-amber-500"
                        >
                            <p className="text-sm font-semibold text-amber-900">
                                ¿Cerrar la ruta #{ruta.id}? {diferencia !== null && `${describirDiferencia(diferencia)}. `}No se puede deshacer.
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={confirmar}
                                    disabled={guardando}
                                    className="py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 focus:ring-2 focus:ring-offset-2 focus:ring-emerald-700 outline-none"
                                >
                                    {guardando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Confirmar cierre
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmando(false)}
                                    disabled={guardando}
                                    className="py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 disabled:opacity-60 focus:ring-2 focus:ring-[#005088] outline-none"
                                >
                                    Volver
                                </button>
                            </div>
                        </div>
                    )}
                </form>
            )}
        </section>
    );
}
