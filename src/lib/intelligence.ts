import { Movement, Product } from './firebase';
import { differenceInDays, subDays } from 'date-fns';

export interface ProductIntelligence {
  productId: string;
  productName: string;
  currentStock: number;
  minStock: number;
  averageDailyOutput: number; // Média de saída diária
  estimatedDaysRemaining: number | 'infinito'; // Dias até acabar
  suggestedReplenishment: number; // Sugestão de compra
  status: 'crítico' | 'alerta' | 'estável';
}

/**
 * Calcula a inteligência de stock para um produto
 * @param product O produto em questão
 * @param movements O histórico de movimentações (idealmente os últimos 30-90 dias)
 */
export function calculateProductIntelligence(
  product: Product,
  movements: Movement[]
): ProductIntelligence {
  // 1. Filtrar apenas saídas (OUT) dos últimos 30 dias para ter uma média recente
  const thirtyDaysAgo = subDays(new Date(), 30);
  const recentOutMovements = movements.filter(m => 
    m.productId === product.id && 
    m.type === 'OUT' && 
    m.timestamp && 
    new Date(m.timestamp.seconds * 1000) >= thirtyDaysAgo
  );

  const totalQuantityOut = recentOutMovements.reduce((acc, m) => acc + m.quantity, 0);
  
  // 2. Média Diária (Total de Saídas / 30 dias)
  const averageDailyOutput = parseFloat((totalQuantityOut / 30).toFixed(2));

  // 3. Dias Restantes (Stock Atual / Média Diária)
  let estimatedDaysRemaining: number | 'infinito' = 'infinito';
  if (averageDailyOutput > 0) {
    estimatedDaysRemaining = Math.floor(product.quantity / averageDailyOutput);
  }

  // 4. Sugestão de Reposição
  // Se o stock atual + o que vai sair nos próximos 7 dias for menor que o mínimo, sugerimos repor
  // Para ser profissional: (Média * 30 dias de cobertura) - Stock Atual
  let suggestedReplenishment = 0;
  const preferredCoverageDays = 30; // Empresa quer stock para 30 dias
  
  if (product.quantity <= product.minStock || (typeof estimatedDaysRemaining === 'number' && estimatedDaysRemaining <= 7)) {
    suggestedReplenishment = Math.max(0, Math.ceil((averageDailyOutput * preferredCoverageDays) - product.quantity + product.minStock));
  }

  // 5. Status
  let status: ProductIntelligence['status'] = 'estável';
  if (product.quantity <= product.minStock) status = 'crítico';
  else if (typeof estimatedDaysRemaining === 'number' && estimatedDaysRemaining <= 10) status = 'alerta';

  return {
    productId: product.id,
    productName: product.name,
    currentStock: product.quantity,
    minStock: product.minStock,
    averageDailyOutput,
    estimatedDaysRemaining,
    suggestedReplenishment,
    status
  };
}
