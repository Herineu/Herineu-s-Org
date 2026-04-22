import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  updateDoc,
  doc,
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import { db, UserProfile } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  CheckCircle2, 
  Eye, 
  History,
  Package,
  User,
  ArrowRight,
  Loader2,
  XCircle,
  Filter
} from 'lucide-react';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Divergence {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  expectedQty: number;
  finalReportedQty: number;
  status: 'PENDING' | 'RESOLVED';
  createdAt: any;
  progressId: string;
}

interface ProgressHistory {
  attemptsHistory: any[];
  systemQtySnapshot: number;
}

export default function Divergences({ user }: { user: UserProfile }) {
  const [divergencies, setDivergencies] = useState<Divergence[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDiv, setSelectedDiv] = useState<Divergence | null>(null);
  const [history, setHistory] = useState<ProgressHistory | null>(null);
  const [resolution, setResolution] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'divergencies'), where('status', '==', 'PENDING'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Divergence));
      setDivergencies(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const loadHistory = async (progressId: string) => {
    const d = await getDoc(doc(db, 'inventory_progress', progressId));
    if (d.exists()) {
      setHistory(d.data() as ProgressHistory);
    }
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDiv || !resolution) return;

    setIsResolving(true);
    try {
      // 1. Mark divergence as resolved
      await updateDoc(doc(db, 'divergencies', selectedDiv.id), {
        status: 'RESOLVED',
        resolution,
        resolvedBy: user.name,
        resolvedAt: serverTimestamp()
      });

      // 2. We could also automatically update the product quantity here if requested
      // For now, we manually audit it.
      
      setSelectedDiv(null);
      setHistory(null);
      setResolution('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsResolving(false);
    }
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin h-8 w-8 text-brand-indigo" /></div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
            <AlertTriangle className="h-8 w-8 text-red-500" />
            Gestão de Divergências
          </h1>
          <p className="text-slate-500">Auditoria de discrepâncias críticas detetadas.</p>
        </div>
        <div className="bg-red-50 px-4 py-2 rounded-full border border-red-100 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs font-bold text-red-700 uppercase tracking-widest">{divergencies.length} Pendentes</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-[10px] font-bold uppercase text-slate-400 tracking-widest px-2 flex items-center gap-2">
            <Filter className="h-3 w-3" /> Lista de Incidências
          </h2>
          {divergencies.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-200">
              <CheckCircle2 className="h-12 w-12 text-emerald-100 mx-auto mb-4" />
              <p className="text-slate-400 font-medium">Tudo limpo! Nenhuma divergência pendente.</p>
            </div>
          ) : (
            divergencies.map(div => (
              <button
                key={div.id}
                onClick={() => { setSelectedDiv(div); loadHistory(div.progressId); }}
                className={cn(
                  "w-full p-6 bg-white rounded-2xl border text-left transition-all hover:border-brand-indigo hover:shadow-lg group",
                  selectedDiv?.id === div.id ? "border-brand-indigo ring-2 ring-brand-indigo/10" : "border-slate-200 shadow-sm"
                )}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="h-10 w-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center shrink-0">
                    <Package className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-medium text-slate-400">
                    {format(div.createdAt?.toDate() || new Date(), 'HH:mm • dd/MM', { locale: ptBR })}
                  </span>
                </div>
                <h3 className="font-bold text-slate-800 truncate">{div.productName}</h3>
                <p className="text-xs text-slate-400 mb-4">{div.sku}</p>
                <div className="flex items-center gap-4 py-3 border-t border-slate-50">
                  <div className="flex-1">
                    <p className="text-[9px] uppercase font-bold text-slate-400">Esperado</p>
                    <p className="text-lg font-black text-slate-700">{div.expectedQty}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-200" />
                  <div className="flex-1">
                    <p className="text-[9px] uppercase font-bold text-red-400">Reportado</p>
                    <p className="text-lg font-black text-red-600">{div.finalReportedQty}</p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:sticky lg:top-8 h-fit">
          <AnimatePresence mode="wait">
            {!selectedDiv ? (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="p-12 text-center bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center min-h-[400px]"
              >
                <Eye className="h-12 w-12 text-slate-200 mb-4" />
                <p className="text-sm font-medium text-slate-400">Selecione uma divergência para analisar os detalhes e o histórico de contagem.</p>
              </motion.div>
            ) : (
              <motion.div
                key="details"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden"
              >
                <header className="p-8 bg-slate-900 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold">Análise Detalhada</h2>
                    <button onClick={() => setSelectedDiv(null)}><XCircle className="h-6 w-6 text-white/40 hover:text-white" /></button>
                  </div>
                  <div className="space-y-1">
                    <p className="text-slate-400 text-xs uppercase font-bold tracking-widest">{selectedDiv.sku}</p>
                    <p className="text-lg font-bold">{selectedDiv.productName}</p>
                  </div>
                </header>

                <div className="p-8 space-y-8">
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2">
                      <History className="h-4 w-4" /> Histórico de Tentativas (Audit Log)
                    </h3>
                    <div className="space-y-3">
                      {history?.attemptsHistory.map((att, i) => (
                        <div key={i} className="flex items-center gap-4 p-4 bg-slate-100 rounded-2xl">
                          <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center text-[10px] font-black text-slate-400">
                            {i + 1}º
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-bold text-slate-800">{att.qty} Unidades</p>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium">
                              <User className="h-3 w-3" /> {att.userName} • {format(new Date(att.timestamp), 'HH:mm')}
                            </div>
                          </div>
                          <div className="px-3 py-1 bg-white rounded-lg text-[10px] font-black text-red-400 uppercase">
                            INCUBADO
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleResolve} className="space-y-4 pt-6 border-t border-slate-100">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-700">Ação de Resolução</label>
                      <textarea
                        required
                        value={resolution}
                        onChange={(e) => setResolution(e.target.value)}
                        placeholder="Descreve o motivo da divergência ou a ação corretiva tomada..."
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm min-h-[100px] focus:ring-2 focus:ring-brand-indigo/20 outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isResolving}
                      className="w-full py-4 bg-brand-indigo text-white rounded-2xl font-bold uppercase text-xs tracking-widest hover:bg-brand-indigo/90 transition-all flex items-center justify-center gap-2"
                    >
                      {isResolving ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                      Resolver e Ajustar
                    </button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
