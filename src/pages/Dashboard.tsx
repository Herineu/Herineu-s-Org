import { useState, useEffect } from 'react';
import { collection, query, limit, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { db, UserProfile, Product, Movement } from '../lib/firebase';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Package, 
  ArrowRight,
  TrendingUp as GainIcon,
  TrendingDown as LossIcon,
  Activity,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';

export default function Dashboard({ user }: { user: UserProfile }) {
  const [stats, setStats] = useState({
    totalProducts: 0,
    lowStock: 0,
    overStock: 0,
    totalValue: 0,
    potentialProfit: 0,
    recentMovements: [] as Movement[]
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const prods = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(prods);
      
      const low = prods.filter(p => p.quantity <= p.minStock).length;
      const over = prods.filter(p => p.maxStock && p.quantity >= p.maxStock).length;
      const totalValue = prods.reduce((acc, p) => acc + (p.costPrice * p.quantity), 0);
      const potentialProfit = prods.reduce((acc, p) => acc + (( (p.salePrice || p.price) - (p.costPrice || 0)) * p.quantity), 0);
      
      setStats(prev => ({
        ...prev,
        totalProducts: prods.length,
        lowStock: low,
        overStock: over,
        totalValue,
        potentialProfit
      }));
    });

    const q = query(collection(db, 'movements'), orderBy('timestamp', 'desc'), limit(10));
    const unsubMovements = onSnapshot(q, (snapshot) => {
      const moves = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Movement));
      setStats(prev => ({ ...prev, recentMovements: moves }));
      
      // Gerar dados para o gráfico dos últimos 7 dias
      const days = Array.from({ length: 7 }, (_, i) => {
        const date = format(subDays(new Date(), i), 'dd/MM');
        const dayMoves = moves.filter(m => m.timestamp && format(new Date(m.timestamp.seconds * 1000), 'dd/MM') === date);
        return {
          name: date,
          entradas: dayMoves.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0),
          saidas: dayMoves.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0)
        };
      }).reverse();
      setChartData(days);
    });

    return () => { unsubProducts(); unsubMovements(); };
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-800 tracking-tight">Consola Operacional</h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1">Bem-vindo, {user.name}. Aqui está o estado do seu negócio.</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 rounded-full border border-emerald-100 self-start sm:self-auto">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[9px] md:text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Sistema Online</span>
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {[
          { label: 'Investido', val: `Kz${stats.totalValue.toLocaleString()}`, detail: 'Custo aquisição', icon: Package, color: 'text-brand-indigo', bg: 'bg-indigo-50' },
          { label: 'Lucro P.', val: `Kz${stats.potentialProfit.toLocaleString()}`, detail: 'Margem total', icon: TrendingUp, color: 'text-emerald-500', bg: 'bg-emerald-50' },
          { label: 'Crítico', val: stats.lowStock, detail: 'Reposição', icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
          { label: 'Status', val: 'OK', detail: 'Sistema estável', icon: Activity, color: 'text-amber-500', bg: 'bg-amber-50' },
        ].map((kpi, i) => (
          <motion.div 
            key={kpi.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
            className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group"
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5 md:mb-1 truncate">{kpi.label}</p>
                <p className="text-lg md:text-2xl font-bold text-slate-800 tracking-tight tabular-nums truncate">{kpi.val}</p>
                <p className="hidden md:block text-[10px] text-slate-400 mt-2 font-medium italic">{kpi.detail}</p>
              </div>
              <div className={cn("p-2 md:p-3 rounded-lg md:rounded-xl transition-colors self-start md:self-auto", kpi.bg, kpi.color)}>
                <kpi.icon className="h-4 w-4 md:h-5 md:w-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-5 md:p-8 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <h3 className="text-[10px] md:text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand-indigo" />
              Tendência (7 Dias)
            </h3>
          </div>
          <div className="h-[250px] md:h-[300px] w-full" style={{ minHeight: '250px' }}>
            {isMounted && chartData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                  <Tooltip 
                     contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '10px' }}
                  />
                  <Area type="monotone" dataKey="entradas" stroke="#10b981" fillOpacity={1} fill="url(#colorIn)" strokeWidth={2} />
                  <Area type="monotone" dataKey="saidas" stroke="#ef4444" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Real-time Alerts */}
        <div className="space-y-6">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Alertas de Gestão</h3>
          <div className="space-y-3">
            {products.filter(p => p.quantity <= p.minStock).length > 0 ? (
              products.filter(p => p.quantity <= p.minStock).slice(0, 3).map(p => (
                <div key={p.id} className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-red-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-100">
                    <ArrowDownRight className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-red-900 truncate">{p.name}</p>
                    <p className="text-[10px] text-red-600 font-bold uppercase">Stock Crítico: {p.quantity} Un.</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-12 text-center bg-emerald-50 border border-emerald-100 rounded-2xl">
                 <Package className="h-8 w-8 text-emerald-500 mx-auto mb-3 opacity-50" />
                 <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Tudo regularizado</p>
              </div>
            )}
            
            {products.filter(p => p.maxStock && p.quantity >= p.maxStock).map(p => (
              <div key={p.id} className="p-4 bg-amber-50 border border-amber-100 rounded-xl flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-amber-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-amber-100">
                  <ArrowUpRight className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-amber-900 truncate">{p.name}</p>
                  <p className="text-[10px] text-amber-600 font-bold uppercase">Excesso: {p.quantity} Un.</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Audit Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-4 md:px-8 md:py-5 border-b border-slate-50 flex items-center justify-between">
           <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Movimentações Recentes</h3>
           <button className="text-[9px] md:text-[10px] font-bold text-brand-indigo uppercase tracking-widest hover:underline px-2">Ver Mais</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <tbody className="divide-y divide-slate-50">
              {stats.recentMovements.slice(0, 5).map(m => (
                <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 md:px-8 py-3 md:py-4">
                    <span className="text-[11px] md:text-xs font-bold text-slate-800 block truncate max-w-[120px] md:max-w-none">{m.productName}</span>
                  </td>
                  <td className="px-4 md:px-8 py-3 md:py-4">
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[9px] md:text-[10px] font-bold uppercase",
                      m.type === 'IN' ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                    )}>{m.type === 'IN' ? 'Entrada' : 'Saída'}</span>
                  </td>
                  <td className="hidden sm:table-cell px-8 py-4 text-xs tabular-nums text-slate-500">
                    {m.quantity} unidades
                  </td>
                  <td className="px-4 md:px-8 py-3 md:py-4 text-right text-[10px] text-slate-400 font-medium">
                    {m.timestamp?.seconds && format(new Date(m.timestamp.seconds * 1000), "HH:mm")}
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
