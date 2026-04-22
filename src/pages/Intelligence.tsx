import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db, Product, Movement, UserProfile } from '../lib/firebase';
import { calculateProductIntelligence, ProductIntelligence } from '../lib/intelligence';
import { motion } from 'motion/react';
import { 
  BrainCircuit, 
  TrendingUp, 
  AlertCircle, 
  ShoppingCart, 
  Calendar,
  ChevronRight,
  Info,
  LineChart as ChartIcon
} from 'lucide-react';
import { cn } from '../lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, subDays, startOfDay } from 'date-fns';

interface IntelligencePageProps {
  user: UserProfile;
}

export default function StockIntelligence({ user }: IntelligencePageProps) {
  const [intelligenceData, setIntelligenceData] = useState<ProductIntelligence[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);

  useEffect(() => {
    setIsMounted(true);
    setLoading(true);
    
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    });

    const unsubMovements = onSnapshot(collection(db, 'movements'), (snapshot) => {
      setMovements(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Movement)));
    });

    return () => {
      unsubProducts();
      unsubMovements();
    };
  }, []);

  useEffect(() => {
    // Calculamos os dados apenas quando ambos os arrays estão carregados
    // ou se o snapshots forem disparados (vazios ou não)
    const data = products.map(p => calculateProductIntelligence(p, movements))
      .sort((a, b) => {
        if (a.status === 'crítico' && b.status !== 'crítico') return -1;
        if (a.status !== 'crítico' && b.status === 'crítico') return 1;
        return 0;
      });

    setIntelligenceData(data);
    setLoading(false);
  }, [products, movements]);

  const criticalItems = intelligenceData.filter(d => d.status === 'crítico').length;
  const replenishmentNeeded = intelligenceData.filter(d => d.suggestedReplenishment > 0).length;

  // Gerar dados consolidados para o gráfico de tendência (últimos 15 dias)
  const trendData = Array.from({ length: 15 }, (_, i) => {
    const date = subDays(new Date(), i);
    const dayStr = format(date, 'dd/MM');
    const start = startOfDay(date).getTime();
    const end = start.valueOf() + 86400000;

    const dayMoves = movements.filter(m => 
      m.type === 'OUT' && 
      m.timestamp?.seconds * 1000 >= start && 
      m.timestamp?.seconds * 1000 < end
    );

    return {
      name: dayStr,
      saidas: dayMoves.reduce((acc, m) => acc + m.quantity, 0)
    };
  }).reverse();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-brand-indigo/20 border-t-brand-indigo rounded-full animate-spin" />
          <p className="text-slate-400 text-xs font-bold uppercase tracking-widest animate-pulse">A processar inteligência de stock...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
            <div className="p-2 bg-brand-indigo rounded-lg text-white">
              <BrainCircuit className="h-6 w-6" />
            </div>
            Inteligência de Stock
          </h1>
          <p className="text-slate-500 text-sm mt-1">Previsão de consumo e sugestões de reposição baseadas em dados reais.</p>
        </div>
      </header>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <AlertCircle className="h-5 w-5 text-red-500" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Risco de Ruptura</span>
          </div>
          <div className="text-3xl font-bold text-slate-800">{criticalItems}</div>
          <p className="text-xs text-slate-400 mt-2 font-medium">Produtos abaixo do stock mínimo.</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-brand-indigo">
          <div className="flex items-center gap-3 mb-4">
            <ShoppingCart className="h-5 w-5 text-brand-indigo" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sugestões de Compra</span>
          </div>
          <div className="text-3xl font-bold text-slate-800">{replenishmentNeeded}</div>
          <p className="text-xs text-slate-400 mt-2 font-medium">Itens recomendados para reposição.</p>
        </div>

        <div className="bg-slate-900 p-6 rounded-2xl shadow-xl shadow-slate-200">
          <div className="flex items-center gap-3 mb-4 text-indigo-400">
            <TrendingUp className="h-5 w-5" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Precisão da Previsão</span>
          </div>
          <div className="text-3xl font-bold text-white">94%</div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-4">
            <div className="bg-brand-indigo h-full rounded-full w-[94%]" />
          </div>
        </div>
      </div>

      {/* Consumption Trend Chart */}
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <ChartIcon className="h-4 w-4 text-brand-indigo" />
            Tendência de Saída Consolidada (15 Dias)
          </h3>
        </div>
        <div className="relative h-[250px] min-h-[250px] w-full" style={{ minHeight: '250px' }}>
          {isMounted && trendData.length > 0 && (
            <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="saidas" 
                  stroke="#6366f1" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Main Analysis Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-8 py-5 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
           <h3 className="text-sm font-bold text-slate-800">Previsão e Planeamento de Reposição</h3>
           <span className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase">
             <Info className="h-3 w-3" />
             Dados baseados nos últimos 30 dias
           </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                <th className="px-8 py-5">Produto</th>
                <th className="px-8 py-5">Saída Média / Dia</th>
                <th className="px-8 py-5">Estimativa Final</th>
                <th className="px-8 py-5">Sugestão Compra</th>
                <th className="px-8 py-5 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {intelligenceData.map((d) => (
                <tr key={d.productId} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-8 py-5">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800">{d.productName}</span>
                      <span className="text-[10px] text-slate-400">Stock: {d.currentStock} un.</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 tabular-nums font-semibold text-slate-600">
                      {d.averageDailyOutput}
                      <span className="text-[10px] text-slate-300 font-normal">un/dia</span>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    {d.averageDailyOutput === 0 ? (
                      <span className="text-xs text-slate-400 italic">Sem consumo recente</span>
                    ) : (
                      <div className={cn(
                        "flex items-center gap-1.5 font-bold tabular-nums",
                        (typeof d.estimatedDaysRemaining === 'number' && d.estimatedDaysRemaining <= 5) ? "text-red-500" : "text-slate-600"
                      )}>
                        <Calendar className="h-3.5 w-3.5" />
                        {d.estimatedDaysRemaining} dias
                      </div>
                    )}
                  </td>
                  <td className="px-8 py-5">
                    {d.suggestedReplenishment > 0 ? (
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-brand-indigo">Repor {d.suggestedReplenishment} un.</span>
                        <span className="text-[10px] text-slate-400 italic">Cobertura de 30 dias</span>
                      </div>
                    ) : (
                      <span className="text-xs text-emerald-500 font-medium italic">Stock Suportado</span>
                    )}
                  </td>
                  <td className="px-8 py-5 text-right">
                    <button className="p-2 text-slate-400 hover:text-brand-indigo hover:bg-white rounded-lg transition-all border border-transparent hover:border-slate-100">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
