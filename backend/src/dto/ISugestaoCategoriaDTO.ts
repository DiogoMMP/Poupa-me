import type {ICategoriaDTO} from './ICategoriaDTO.js';
import type {OrigemSugestaoType} from '../domain/Transacao/ValueObjects/OrigemSugestao.js';

/**
 * Response of GET /ia-categorizacao/sugerir: the suggested categoria and the layer that suggested it.
 */
export interface ISugestaoCategoriaDTO {
    categoria: ICategoriaDTO;
    origem: OrigemSugestaoType;
}
