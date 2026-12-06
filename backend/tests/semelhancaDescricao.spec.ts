import { describe, it, expect } from '@jest/globals';
import { calcularSemelhancas, palavrasDaDescricao } from '../src/utils/semelhancaDescricao.js';

/** 'compra aa', 'compra bb', …, 'compra tt': 20 descricoes that only share "compra". */
const COMPRAS = 'abcdefghijklmnopqrst'.split('').map(letra => `compra ${letra}${letra}`);

describe('palavrasDaDescricao', () => {
    it('palavras sem 1 letra e sem repetidas', () => {
        expect(palavrasDaDescricao('a pingo doce pingo s')).toEqual(['pingo', 'doce']);
    });

    it('descrição vazia', () => {
        expect(palavrasDaDescricao('')).toEqual([]);
    });
});

describe('calcularSemelhancas', () => {
    it('sem documentos', () => {
        expect(calcularSemelhancas('continente', [])).toEqual([]);
    });

    it('palavras nunca vistas não contam', () => {
        const semelhancas = calcularSemelhancas('continente matosinhos', ['continente bom dia', 'pingo doce', 'continente']);

        expect(semelhancas).toHaveLength(3);
        expect(semelhancas[0]).toBeCloseTo(1);
        expect(semelhancas[1]).toBeCloseTo(0);
        expect(semelhancas[2]).toBeCloseTo(1);
    });

    it('palavra comum pesa menos', () => {
        const semelhancas = calcularSemelhancas('compra continente', ['compra fnac', 'compra zara', 'compra worten', 'continente bom dia']);
        const [compraFnac = 0, , , continenteBomDia = 0] = semelhancas;

        expect(continenteBomDia).toBeGreaterThan(compraFnac);
        expect(compraFnac).toBeLessThan(0.5);
        expect(compraFnac + continenteBomDia).toBeCloseTo(1);
    });

    it('sem palavras conhecidas, tudo 0', () => {
        expect(calcularSemelhancas('leroy merlin', ['pingo doce', 'galp'])).toEqual([0, 0]);
    });

    it('palavras frequentes ignoradas', () => {
        expect(COMPRAS).toHaveLength(20);
        expect(calcularSemelhancas('compra zz', COMPRAS)).toEqual(Array(20).fill(0));
    });

    it('abaixo de 20 documentos não há filtro', () => {
        expect(calcularSemelhancas('compra zz', COMPRAS.slice(0, 19))).toEqual(Array(19).fill(1));
    });
});
