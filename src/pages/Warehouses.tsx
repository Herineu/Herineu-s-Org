import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db, UserProfile, Warehouse } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Search, Edit2, Trash2, X, MapPin, Building2, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { ConfirmationDialog } from '../components/ConfirmationDialog';

interface WarehousesProps {
  user: UserProfile;
}

export default function Warehouses({ user }: WarehousesProps) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    location: '',
    type: 'armazem' as Warehouse['type']
  });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'warehouses'), (snapshot) => {
      setWarehouses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Warehouse)));
      setLoading(false);
    });
    return unsub;
  }, []);

  const openModal = (warehouse?: Warehouse) => {
    if (warehouse) {
      setEditingWarehouse(warehouse);
      setFormData({
        name: warehouse.name,
        location: warehouse.location,
        type: warehouse.type
      });
    } else {
      setEditingWarehouse(null);
      setFormData({ name: '', location: '', type: 'armazem' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role !== 'admin') return;

    try {
      if (editingWarehouse) {
        await updateDoc(doc(db, 'warehouses', editingWarehouse.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'warehouses'), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      setError('Erro ao salvar armazém.');
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'warehouses', id));
    } catch (err) {
      console.error('Erro ao eliminar armazém:', err);
      setError('Erro ao eliminar armazém.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (id: string) => {
    setConfirmDeleteId(id);
    setIsConfirmOpen(true);
  };

  const filtered = warehouses.filter(w => 
    w.name.toLowerCase().includes(search.toLowerCase()) || 
    w.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Gestão de Localizações</h1>
          <p className="text-slate-500 text-sm mt-1">Configure múltiplos armazéns, lojas ou depósitos.</p>
        </div>
        {user.role === 'admin' && (
          <button 
            onClick={() => openModal()}
            className="flex items-center gap-2 px-6 py-2.5 bg-brand-indigo text-white rounded-lg hover:bg-indigo-700 transition-all font-medium text-sm"
          >
            <Plus className="h-4 w-4" />
            Nova Localização
          </button>
        )}
      </header>

      <div className="bg-white p-2 rounded-lg border border-slate-200 flex items-center gap-3 shadow-sm max-w-md">
        <Search className="h-4 w-4 text-slate-400 ml-3" />
        <input 
          type="text" 
          placeholder="Pesquisar armazém..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-transparent outline-none text-sm py-2"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((w) => (
          <motion.div 
            layout key={w.id}
            className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-400 group-hover:text-brand-indigo group-hover:bg-indigo-50 transition-colors">
                <Building2 className="h-6 w-6" />
              </div>
              {user.role === 'admin' && (
                <div className="flex gap-1">
                  <button onClick={() => openModal(w)} className="p-2 text-slate-400 hover:text-brand-indigo hover:bg-slate-50 rounded-lg transition-colors">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button 
                    disabled={deletingId === w.id}
                    onClick={() => {
                      console.log('Botão Excluir (Warehouses) clicado para:', w.id);
                      confirmDelete(w.id);
                    }} 
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    {deletingId === w.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              )}
            </div>
            <h3 className="font-bold text-slate-800 text-lg">{w.name}</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">{w.type}</p>
            <div className="mt-4 flex items-center gap-2 text-slate-500 text-sm">
              <MapPin className="h-4 w-4 text-slate-300" />
              {w.location}
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden">
               <div className="px-8 py-5 border-b border-slate-100 flex justify-between items-center">
                 <h3 className="font-bold text-slate-800 uppercase text-xs tracking-widest">{editingWarehouse ? 'Editar' : 'Novo'} Local</h3>
                 <button onClick={() => setIsModalOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
               </div>
               <form onSubmit={handleSave} className="p-8 space-y-6">
                 {error && <p className="text-red-500 text-xs bg-red-50 p-3 rounded">{error}</p>}
                 <div>
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Nome do Local</label>
                   <input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-indigo/20 outline-none" placeholder="Ex: Armazém Central, Loja 01..." />
                 </div>
                 <div>
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Morada / Localização</label>
                   <input required value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-indigo/20 outline-none" placeholder="Rua, Cidade..." />
                 </div>
                 <div>
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Tipo de Unidade</label>
                   <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-indigo/20 outline-none appearance-none">
                     <option value="armazem">Armazém (Geral)</option>
                     <option value="loja">Loja (Venda Directa)</option>
                     <option value="deposito">Depósito (Reserva)</option>
                   </select>
                 </div>
                 <button type="submit" className="w-full py-3 bg-brand-indigo text-white font-bold uppercase text-xs tracking-widest rounded-lg shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                   Confirmar Registo
                 </button>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    <ConfirmationDialog 
      isOpen={isConfirmOpen}
      onClose={() => setIsConfirmOpen(false)}
      onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
      title="Eliminar Armazém"
      message="Tem a certeza que deseja eliminar este armazém? Esta ação não pode ser desfeita."
    />
    </div>
  );
}
