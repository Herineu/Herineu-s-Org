import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, limit, deleteDoc, doc, updateDoc, increment, getDoc } from 'firebase/firestore';
import { db, UserProfile, Movement, Product } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Calendar, Filter, ArrowUpCircle, ArrowDownCircle, History as HistoryIcon, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { ConfirmationDialog } from '../components/ConfirmationDialog';

interface HistoryProps {
  user: UserProfile;
}

export default function History({ user }: HistoryProps) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmDeleteMovement, setConfirmDeleteMovement] = useState<Movement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'movements'), orderBy('timestamp', 'desc'), limit(100));
    const unsub = onSnapshot(q, (snapshot) => {
      setMovements(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Movement)));
      setLoading(false);
    });
    return unsub;
  }, []);

  const handleDelete = async (movement: Movement) => {
    setDeletingId(movement.id);
    setError(null);

    try {
      const productRef = doc(db, 'products', movement.productId);
      const productSnap = await getDoc(productRef);
      
      if (productSnap.exists()) {
        const qtyDiff = movement.type === 'IN' ? -movement.quantity : movement.quantity;
        await updateDoc(productRef, {
          quantity: increment(qtyDiff)
        });
      }

      await deleteDoc(doc(db, 'movements', movement.id));
    } catch (err) {
      console.error('Erro na exclusão do histórico:', err);
      setError('Erro ao eliminar movimento e reverter stock.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (movement: Movement) => {
    setConfirmDeleteMovement(movement);
    setIsConfirmOpen(true);
  };

  const filteredMovements = movements.filter(m => {
    const matchesSearch = m.productName.toLowerCase().includes(search.toLowerCase()) || 
                          m.userName.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'ALL' || m.type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Histórico de Movimentos</h1>
        <p className="text-slate-500 text-sm mt-1">Auditoria detalhada de todas as alterações de stock.</p>
      </header>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-2 bg-white p-2 rounded-lg border border-slate-200 flex items-center gap-3 shadow-sm">
          <Search className="h-4 w-4 text-slate-400 ml-3" />
          <input 
            type="text" 
            placeholder="Produto ou operador..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent outline-none text-sm py-2"
          />
        </div>
        <div className="md:col-span-2 bg-slate-200/50 p-1 rounded-xl flex items-center gap-1 shadow-inner">
          {(['ALL', 'IN', 'OUT'] as const).map(type => (
            <button 
              key={type}
              onClick={() => setFilterType(type)}
              className={cn(
                "flex-1 py-2 text-[10px] font-bold rounded-lg transition-all uppercase tracking-widest",
                filterType === type 
                   ? "bg-white text-slate-800 shadow-sm border border-slate-200" 
                  : "text-slate-500 hover:text-slate-700 hover:bg-white/40"
              )}
            >
              {type === 'ALL' ? 'Todos' : type === 'IN' ? 'Entradas' : 'Saídas'}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-center gap-3 text-red-600 text-xs font-bold"
          >
            <AlertCircle className="h-4 w-4" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Timeline List */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex justify-center p-12"><div className="animate-spin h-6 w-6 border-2 border-slate-200 border-t-indigo-600 rounded-full" /></div>
        ) : filteredMovements.length === 0 ? (
          <div className="bg-white p-24 text-center rounded-xl border border-slate-200 shadow-sm">
             <HistoryIcon className="h-10 w-10 text-slate-100 mx-auto mb-3" />
            <p className="text-slate-400 font-medium italic text-sm">Sem registos encontrados para os filtros aplicados.</p>
          </div>
        ) : (
          filteredMovements.map((move, idx) => (
            <motion.div
              key={move.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.02 }}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 group"
            >
              <div className="flex items-center gap-6">
                <div className={cn(
                  "h-14 w-1 flex shrink-0 rounded-full",
                  move.type === 'IN' ? "bg-emerald-500" : "bg-red-500"
                )} />
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-slate-800 tracking-tight">{move.productName}</h3>
                    <span className={move.type === 'IN' ? 'pill-in' : 'pill-out'}>
                      {move.type === 'IN' ? 'Entrada' : 'Saída'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-500">
                    <div className="flex items-center gap-1.5 text-xs font-semibold bg-slate-50 px-2 py-1 rounded border border-slate-100">
                      {move.type === 'IN' ? <ArrowUpCircle className="h-3 w-3 text-emerald-500" /> : <ArrowDownCircle className="h-3 w-3 text-red-500" />}
                      <span className={move.type === 'IN' ? 'text-emerald-700' : 'text-red-700'}>
                        {move.quantity} Unidades
                      </span>
                    </div>
                    <span className="text-[11px] font-medium">• Por {move.userName}</span>
                  </div>
                  {move.note && (
                    <div className="bg-brand-bg/40 p-2.5 rounded-lg border border-slate-100/50 mt-2">
                       <p className="text-[11px] text-slate-500 italic leading-relaxed">"{move.note}"</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4 text-right md:flex-row md:items-center">
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-2 text-slate-400 bg-slate-50 md:bg-transparent px-3 py-1.5 md:p-0 rounded-full md:rounded-none">
                    <Calendar className="h-3 w-3" />
                    <span className="text-[11px] font-bold tabular-nums">
                      {move.timestamp?.seconds && format(new Date(move.timestamp.seconds * 1000), "dd/MM/yyyy • HH:mm")}
                    </span>
                  </div>
                  <p className="hidden md:block text-[10px] text-slate-200 font-mono select-none tracking-tighter opacity-0 group-hover:opacity-100 transition-opacity">
                    REF:{move.id.toUpperCase().slice(0,10)}
                  </p>
                </div>

                {user.role === 'admin' && (
                  <button 
                    disabled={deletingId === move.id}
                    onClick={() => {
                      console.log('Botão Excluir (Histórico) clicado para:', move.id);
                      confirmDelete(move);
                    }}
                    className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  >
                    {deletingId === move.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>
      
      <ConfirmationDialog 
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => confirmDeleteMovement && handleDelete(confirmDeleteMovement)}
        title="Eliminar Movimentação"
        message="Tem a certeza que deseja eliminar este registo? O stock do produto será revertido automaticamente para o estado anterior."
      />
    </div>
  );
}
