import { OrigemSugestao } from '../../ia-categorizacao/dto/ia-categorizacao.dto';

// Date components
export interface DataProps {
  dia: number;
  mes: number;
  ano: number;
}

// Money representation
export interface DinheiroProps {
  valor: number;
  moeda: string;
}

// Category structure
export interface CategoriaProps {
  id?: string;
  nome: string;
  icon: string;
}

export interface EntityReferenceProps {
  id: string;
  nome?: string;
  descricao?: string;
  icon?: string;
}

// Transaction DTO returned by the API
export interface TransacoesDTO {
  id: string;
  data: DataProps;
  descricao: string;
  valor: DinheiroProps;
  tipo: string;
  categoria: CategoriaProps;
  status: string;
  conta?: EntityReferenceProps;
  cartaoCredito?: EntityReferenceProps;
  contaDestino?: EntityReferenceProps;
  contaPoupanca?: EntityReferenceProps;
  user?: EntityReferenceProps;
  userId?: string;
}

// Payload for creating transactions
export interface TransacoesInputDTO {
  data: DataProps;
  descricao: string;
  valor: DinheiroProps;
  categoriaId: string;
  contaId?: string;
  cartaoCreditoId?: string;
  contaDestinoId?: string; // Only for monthly expense - destination account id
  userId?: string; // normally set by the server from authenticated user
  categoriaSugeridaId?: string; // categoria proposta pela sugestão automática (enviada com origemSugestao)
  origemSugestao?: OrigemSugestao; // camada que fez a sugestão
}

export interface TransacoesReembolsoDTO {
  data: DataProps;
  descricao: string;
  valor: DinheiroProps;
  categoriaId: string;
  contaId?: string;
  cartaoCreditoId?: string;
  userId?: string;
  categoriaSugeridaId?: string; // categoria proposta pela sugestão automática (enviada com origemSugestao)
  origemSugestao?: OrigemSugestao; // camada que fez a sugestão
}

export interface TransacoesUpdateDTO {
  data?: DataProps;
  descricao?: string;
  valor?: DinheiroProps;
  tipo?: string;
  categoriaId?: string;
  status?: string;
  contaId?: string;
  cartaoCreditoId?: string;
  contaDestinoId?: string; // For monthly expense
}
