import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { normalizarDescricao, normalizarNomeCategoria } from '../src/utils/normalizarDescricao.js';

/** The examples live in a JSON file, so they can be read and extended without touching the test. */
const exemplos = JSON.parse(
    readFileSync(new URL('./fixtures/exemplos_normalizacao.json', import.meta.url), 'utf-8')
) as { entrada: string; esperado: string }[];

describe('normalizarDescricao', () => {
    it('has the shared examples', () => {
        expect(exemplos.length).toBeGreaterThanOrEqual(12);
    });

    it.each(exemplos)('normalizes "$entrada" to "$esperado"', ({ entrada, esperado }) => {
        expect(normalizarDescricao(entrada)).toBe(esperado);
    });
});

describe('normalizarNomeCategoria', () => {
    it.each([
        ['Outras Despesas (Outros)', 'outras despesas outros'],
        ['OUTRAS DESPESAS - OUTROS', 'outras despesas outros'],
        ['Nível 1', 'nivel 1'],
        ['  Renda-2 ', 'renda 2']
    ])('normalizes "%s" to "%s", keeping digits', (entrada, esperado) => {
        expect(normalizarNomeCategoria(entrada)).toBe(esperado);
    });
});
