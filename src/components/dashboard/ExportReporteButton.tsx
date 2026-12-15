'use client';

import { FileDown } from 'lucide-react';
import { generarCsv } from '@/lib/csv';

type ExportReporteButtonProps = {
    ingresosTotales: string;
    cuentasPorCobrar: string;
    pedidosPendientes: string;
    fechaArchivo: string;
};

export function ExportReporteButton({
    ingresosTotales,
    cuentasPorCobrar,
    pedidosPendientes,
    fechaArchivo,
}: ExportReporteButtonProps) {
    const handleExport = () => {
        const csv = generarCsv([
            ['Métrica', 'Valor'],
            ['Ingresos Totales', ingresosTotales],
            ['Cuentas por Cobrar', cuentasPorCobrar],
            ['Pedidos Pendientes', pedidosPendientes],
        ]);

        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `reporte_sgdf_${fechaArchivo}.csv`;
        enlace.click();
        URL.revokeObjectURL(url);
    };

    return (
        <button
            type="button"
            onClick={handleExport}
            className="bg-[#005088] text-white px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-[#003d66] transition-colors shadow-lg shadow-[#005088]/20"
        >
            <FileDown size={18} />
            Exportar Reporte
        </button>
    );
}
