import { describe, expect, it } from 'vitest';
import { generarCsv } from './csv';

const sinBom = (csv: string) => csv.replace(/^﻿/, '');

describe('generarCsv() (DEF-17)', () => {
    it('empieza con BOM y separa con punto y coma', () => {
        const csv = generarCsv([['Métrica', 'Valor'], ['Pedidos Pendientes', 3]]);
        expect(csv.charCodeAt(0)).toBe(0xfeff);
        expect(sinBom(csv)).toBe('Métrica;Valor\r\nPedidos Pendientes;3\r\n');
    });

    it.each([
        ['comillas', 'Flores "La Paz"', '"Flores ""La Paz"""'],
        ['punto y coma', 'a;b', '"a;b"'],
        ['salto de línea', 'a\nb', '"a\nb"'],
    ])('escapa %s', (_caso, valor, esperado) => {
        expect(sinBom(generarCsv([[valor]]))).toBe(`${esperado}\r\n`);
    });

    it.each(['=1+1', '+1', '-1', '@SUMA(A1)'])('%s no se interpreta como fórmula', (valor) => {
        expect(sinBom(generarCsv([[valor]]))).toBe(`'${valor}\r\n`);
    });

    it('un número negativo sigue siendo número', () => {
        expect(sinBom(generarCsv([[-5]]))).toBe('-5\r\n');
    });
});
