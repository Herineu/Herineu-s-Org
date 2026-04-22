import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db, UserProfile, Supplier } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Search, Edit2, Trash2, X, Users, Mail, Phone, MapPin, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { ConfirmationDialog } from '../components/ConfirmationDialog';

interface SuppliersProps {
  user: UserProfile;
}

export default function Suppliers({ user }: SuppliersProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    contact: '',
    email: '',
    address: ''
  });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'suppliers'), (snapshot) => {
      setSuppliers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Supplier)));
      setLoading(false);
    });
    return unsub;
  }, []);

  const openModal = (supplier?: Supplier) => {
    if (supplier) {
      setEditingSupplier(supplier);
      setFormData({
        name: supplier.name,
        contact: supplier.contact,
        email: supplier.email,
        address: supplier.address
      });
    } else {
      setEditingSupplier(null);
      setFormData({ name: '', contact: '', email: '', address: '' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role !== 'admin') {
      setError('Aenas administradores podem gerir fornecedores.');
      return;
    }

    try {
      if (editingSupplier) {
        await updateDoc(doc(db, 'suppliers', editingSupplier.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'suppliers'), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
      setError('');
    } catch (err) {
      setError('Erro ao salvar fornecedor.');
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'suppliers', id));
    } catch (err) {
      console.error('Erro ao eliminar fornecedor:', err);
      setError('Erro ao eliminar fornecedor.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (id: string) => {
    setConfirmDeleteId(id);
    setIsConfirmOpen(true);
  };

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Gestão de Fornecedores</h1>
          <p className="text-slate-500 text-sm mt-1">Registe e organize os seus parceiros comerciais.</p>
        </div>
        
        {user.role === 'admin' && (
          <button
            onClick={() => openModal()}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-indigo text-white rounded-lg hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 font-medium text-sm"
          >
            <Plus className="h-4 w-4" />
            Novo Fornecedor
          </button>
        )}
      </div>

      <div className="bg-white p-2 rounded-lg border border-slate-200 flex items-center gap-3 shadow-sm max-w-md">
        <Search className="h-4 w-4 text-slate-400 ml-3" />
        <input 
          type="text" 
          placeholder="Pesquisar por nome ou email..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-transparent outline-none text-sm py-2"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSuppliers.map((supplier) => (
          <motion.div
            key={supplier.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 hover:shadow-md transition-shadow relative group"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-10 h-10 rounded-lg bg-brand-indigo/5 flex items-center justify-center text-brand-indigo">
                <Users className="h-5 w-5" />
              </div>
              {user.role === 'admin' && (
                <div className="flex gap-2">
                   <button 
                     onClick={() => {
                       console.log('Botão Editar (Suppliers) clicado para:', supplier.id);
                       openModal(supplier);
                     }}
                     className="p-1.5 text-slate-400 hover:text-brand-indigo transition-colors hover:bg-slate-50 rounded-lg"
                   >
                     <Edit2 className="h-4 w-4" />
                   </button>
                   <button 
                     disabled={deletingId === supplier.id}
                     onClick={() => {
                       console.log('Botão Excluir (Suppliers) clicado para:', supplier.id);
                       confirmDelete(supplier.id);
                     }} 
                     className="p-1.5 text-slate-400 hover:text-red-500 transition-colors hover:bg-red-50 rounded-lg"
                   >
                     {deletingId === supplier.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                   </button>
                </div>
              )}
            </div>
            
            <h3 className="font-bold text-slate-800 mb-4">{supplier.name}</h3>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <Mail className="h-3.5 w-3.5 text-slate-300" />
                {supplier.email}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <Phone className="h-3.5 w-3.5 text-slate-300" />
                {supplier.contact}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-300" />
                <span className="truncate">{supplier.address || 'Sem morada'}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
               onClick={() => setIsModalOpen(false)}
               className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }}
              className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-8 py-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">
                  {editingSupplier ? 'Editar Fornecedor' : 'Novo Fornecedor'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-10 space-y-6">
                {error && <p className="text-red-600 text-xs font-bold bg-red-50 p-4 rounded-lg border border-red-100">{error}</p>}
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Nome da Empresa</label>
                    <input type="text" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="form-input w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Contacto</label>
                      <input type="text" required value={formData.contact} onChange={e => setFormData({...formData, contact: e.target.value})} className="form-input w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Email</label>
                      <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="form-input w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Morada</label>
                    <textarea value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className="form-input w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo text-sm h-24 resize-none" />
                  </div>
                </div>

                <div className="pt-6 flex gap-3">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border border-slate-200 rounded-lg hover:bg-slate-50 transition-all">CANCELAR</button>
                  <button type="submit" className="flex-[2] py-3 bg-brand-indigo text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100">GUARDAR FORNECEDOR</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    <ConfirmationDialog 
      isOpen={isConfirmOpen}
      onClose={() => setIsConfirmOpen(false)}
      onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
      title="Eliminar Fornecedor"
      message="Tem a certeza que deseja eliminar este fornecedor? Esta ação não pode ser desfeita."
    />
    </div>
  );
}
