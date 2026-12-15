// Exportación del reporte del Panel sin dependencias externas (DEF-17).
// Separador «;» y BOM UTF-8: así Excel en español separa las columnas y muestra
// bien las tildes al abrir el archivo.

const SEPARADOR = ';';
const BOM = '﻿';

/** Excel ejecuta como fórmula un texto que empieza con estos caracteres. */
const PARECE_FORMULA = /^[=+\-@\t\r]/;

function celda(valor: string | number): string {
    const texto = typeof valor === 'string' && PARECE_FORMULA.test(valor) ? `'${valor}` : String(valor);
    return /[";\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

export function generarCsv(filas: ReadonlyArray<ReadonlyArray<string | number>>): string {
    return BOM + filas.map((fila) => fila.map(celda).join(SEPARADOR)).join('\r\n') + '\r\n';
}
