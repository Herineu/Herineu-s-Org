import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, doc, onSnapshot, serverTimestamp, increment } from 'firebase/firestore';
import { db, UserProfile, Product, Movement } from '../lib/firebase';
import { motion } from 'motion/react';
import { ArrowUpCircle, ArrowDownCircle, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface MovementsProps {
  user: UserProfile;
}

export default function Movements({ user }: MovementsProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<'IN' | 'OUT'>('IN');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState<Movement['reason']>('venda');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (type === 'IN') setReason('estoque_inicial');
    else setReason('venda');
  }, [type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || quantity <= 0) return;

    setLoading(true);
    setMessage({ text: '', type: '' });

    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    // Validation for OUT
    if (type === 'OUT' && product.quantity < quantity) {
      setMessage({ text: 'Stock insuficiente para esta saída.', type: 'error' });
      setLoading(false);
      return;
    }

    try {
      // 1. Record movement
      await addDoc(collection(db, 'movements'), {
        productId: selectedProductId,
        productName: product.name,
        type,
        reason,
        quantity,
        userId: user.uid,
        userName: user.name,
        note,
        timestamp: serverTimestamp()
      });

      // 2. Update product quantity
      await updateDoc(doc(db, 'products', selectedProductId), {
        quantity: increment(type === 'IN' ? quantity : -quantity),
        updatedAt: serverTimestamp()
      });

      setMessage({ text: `Submetido com sucesso: ${type === 'IN' ? 'Entrada' : 'Saída'} de ${quantity} ${product.name}`, type: 'success' });
      
      // Reset form
      setQuantity(1);
      setNote('');
    } catch (err) {
      setMessage({ text: 'Erro ao processar movimentação.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Efectuar Movimentação</h1>
        <p className="text-slate-500 text-sm mt-1">Registe entradas de fornecedores ou saídas de stock.</p>
      </header>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden">
        <div className="flex border-b border-slate-100">
          <button 
            onClick={() => setType('IN')}
            className={cn(
              "flex-1 py-5 flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-widest transition-all",
              type === 'IN' ? "bg-emerald-50 text-emerald-700 border-b-2 border-emerald-500" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
            )}
          >
            <ArrowUpCircle className={cn("h-4 w-4", type === 'IN' ? "text-emerald-500" : "text-slate-300")} />
            Entrada
          </button>
          <button 
            onClick={() => setType('OUT')}
            className={cn(
              "flex-1 py-5 flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-widest transition-all",
              type === 'OUT' ? "bg-red-50 text-red-700 border-b-2 border-red-500" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
            )}
          >
            <ArrowDownCircle className={cn("h-4 w-4", type === 'OUT' ? "text-red-500" : "text-slate-300")} />
            Saída
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-10 space-y-8">
          {message.text && (
            <div className={cn(
              "p-4 rounded-lg text-xs font-bold uppercase tracking-tight border",
              message.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-red-50 border-red-100 text-red-700"
            )}>
              {message.text}
            </div>
          )}

          <div className="space-y-6">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">Artigo em Stock</label>
              <select
                required
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm appearance-none cursor-pointer"
              >
                <option value="">Pesquise e selecione um produto...</option>
                {products.sort((a, b) => a.name.localeCompare(b.name)).map(p => (
                  <option key={p.id} value={p.id}>{p.name} (Disponível: {p.quantity})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">Motivo da Movimentação</label>
              <select
                required
                value={reason}
                onChange={(e) => setReason(e.target.value as any)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm appearance-none cursor-pointer capitalize"
              >
                {type === 'IN' ? (
                  <>
                    <option value="estoque_inicial">Stock Inicial / Compra</option>
                    <option value="ajuste">Ajuste de Inventário (+)</option>
                  </>
                ) : (
                  <>
                    <option value="venda">Venda / Saída Comercial</option>
                    <option value="perda">Perda / Quebra / Dano</option>
                    <option value="ajuste">Ajuste de Inventário (-)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">Quantidade a movimentar</label>
              <input 
                type="number"
                required
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value))}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">Nota ou Referência Externa</label>
              <textarea 
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex: Factura fornecedor, Devolução, etc."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm resize-none h-24"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !selectedProductId}
            className={cn(
              "w-full py-4 rounded-lg text-white text-xs font-bold uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-3 disabled:opacity-50",
              type === 'IN' ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-100" : "bg-red-600 hover:bg-red-700 shadow-red-100"
            )}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
              <>
                {type === 'IN' ? <ArrowUpCircle className="h-4 w-4" /> : <ArrowDownCircle className="h-4 w-4" />}
                Confirmar {type === 'IN' ? 'Entrada' : 'Saída'}
              </>
            )}
          </button>
        </form>
      </div>

      <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 flex gap-4 text-slate-500 text-xs italic leading-relaxed">
        <div className="h-8 w-8 shrink-0 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 font-bold not-italic">?</div>
        <p>As movimentações actualizam o inventário global em tempo real. Certifique-se que as quantidades físicas correspondem ao registo digital.</p>
      </div>
    </div>
  );
}
