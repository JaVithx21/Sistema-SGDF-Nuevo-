// Estados de un pedido (DEF-20). Son los mismos que admite la base
// (pedidos_estado_check): «confirmado» nunca existió en ella.

export const ESTADOS_PEDIDO = ['pendiente', 'entregado', 'anulado'] as const;
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export function esEstadoPedido(valor: unknown): valor is EstadoPedido {
    return (ESTADOS_PEDIDO as readonly unknown[]).includes(valor);
}

/** Devuelve el motivo por el que no se puede hacer el cambio, o null si se puede. */
export function motivoCambioInvalido(actual: string, nuevo: EstadoPedido): string | null {
    if (actual === 'anulado') return 'No se puede modificar un pedido anulado.';
    if (actual === 'entregado') {
        return nuevo === 'anulado'
            ? 'No se puede anular un pedido que ya fue entregado. Las flores ya salieron de bodega.'
            : 'Este pedido ya fue entregado.';
    }
    if (nuevo === 'pendiente') return 'El pedido ya está pendiente.';
    return null;
}
