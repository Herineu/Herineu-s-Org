import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp, getDocs } from 'firebase/firestore';
import { db, UserProfile, Product, Supplier } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Package, Users, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { ConfirmationDialog } from '../components/ConfirmationDialog';

interface ProductsProps {
  user: UserProfile;
}

export default function Products({ user }: ProductsProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [error, setError] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    quantity: 0,
    costPrice: 0,
    salePrice: 0,
    price: 0, // maintaining for compatibility
    minStock: 5,
    maxStock: 100,
    supplierId: '',
    warehouseId: ''
  });

  useEffect(() => {
    const unsubProds = onSnapshot(collection(db, 'products'), (snapshot) => {
      const prods = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(prods);
      setLoading(false);
    });

    const unsubSupps = onSnapshot(collection(db, 'suppliers'), (snapshot) => {
      setSuppliers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Supplier)));
    });

    const unsubWare = onSnapshot(collection(db, 'warehouses'), (snapshot) => {
      setWarehouses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubProds();
      unsubSupps();
      unsubWare();
    };
  }, []);

  const openModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        sku: product.sku,
        category: product.category,
        quantity: product.quantity,
        costPrice: product.costPrice || 0,
        salePrice: product.salePrice || product.price || 0,
        price: product.price,
        minStock: product.minStock,
        maxStock: product.maxStock || 100,
        supplierId: product.supplierId || '',
        warehouseId: product.warehouseId || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({ 
        name: '', 
        sku: '', 
        category: '', 
        quantity: 0, 
        costPrice: 0,
        salePrice: 0,
        price: 0, 
        minStock: 5,
        maxStock: 100,
        supplierId: '',
        warehouseId: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role !== 'admin') {
      setError('Apenas administradores podem gerir produtos.');
      return;
    }

    try {
      const finalData = {
        ...formData,
        price: formData.salePrice // Sync compatibility field
      };

      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), {
          ...finalData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'products'), {
          ...finalData,
          updatedAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setError('Erro ao salvar produto. Verifique a sua conexão.');
    }
  };

  const handleDelete = async (id: string) => {
    console.log('Executando deleteDoc no Firestore:', id);
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'products', id));
      console.log('Produto eliminado com sucesso');
    } catch (err) {
      console.error('Erro ao eliminar produto:', err);
      setError('Erro ao eliminar produto.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (id: string) => {
    setConfirmDeleteId(id);
    setIsConfirmOpen(true);
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-800 tracking-tight">Gestão de Inventário</h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1">Controle total dos seus produtos e níveis de stock.</p>
        </div>
        
        {user.role === 'admin' && (
          <button
            onClick={() => openModal()}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-indigo text-white rounded-lg hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 font-medium text-xs md:text-sm"
          >
            <Plus className="h-4 w-4" />
            Novo Produto
          </button>
        )}
      </div>

      <div className="bg-white p-2 rounded-lg border border-slate-200 flex items-center gap-3 shadow-sm w-full md:max-w-md">
        <Search className="h-4 w-4 text-slate-400 ml-3" />
        <input 
          type="text" 
          placeholder="Pesquisar..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-transparent outline-none text-xs md:text-sm py-2"
        />
      </div>

      <div className="table-container">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 text-[9px] md:text-[10px] uppercase tracking-wider font-bold">
                <th className="px-3 md:px-8 py-4 md:py-5 w-10">Status</th>
                <th className="px-3 md:px-8 py-4 md:py-5">Produto</th>
                <th className="px-3 md:px-8 py-4 md:py-5">Stock</th>
                <th className="hidden sm:table-cell px-8 py-5">Preço</th>
                <th className="hidden lg:table-cell px-8 py-5">Margem</th>
                <th className="px-3 md:px-8 py-4 md:py-5 text-right w-20 md:w-auto">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs md:text-sm">
              {filteredProducts.map((p) => {
                const isCritical = p.quantity <= p.minStock;
                const isOverstock = p.maxStock && p.quantity >= p.maxStock;
                
                return (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition-all group">
                    <td className="px-3 md:px-8 py-4 md:py-5">
                      <div className={cn(
                        "w-2 h-2 md:w-2.5 md:h-2.5 rounded-full mx-auto md:mx-0",
                        isCritical ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" :
                        isOverstock ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" :
                        "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                      )} />
                    </td>
                    <td className="px-3 md:px-8 py-4 md:py-5">
                      <p className="font-bold text-slate-800 truncate max-w-[100px] md:max-w-none">{p.name}</p>
                      <p className="text-[9px] md:text-[10px] uppercase text-slate-400 tracking-widest font-semibold mt-0.5 truncate">{p.sku}</p>
                    </td>
                    <td className="px-3 md:px-8 py-4 md:py-5">
                       <span className={cn(
                         "px-2 py-0.5 rounded-full text-[10px] md:text-xs font-bold tabular-nums block w-fit",
                         isCritical ? "bg-red-50 text-red-600 border border-red-100" : 
                         isOverstock ? "bg-amber-50 text-amber-600 border border-amber-100" :
                         "bg-slate-100 text-slate-700"
                       )}>
                         {p.quantity} <span className="hidden md:inline">/ {p.maxStock || '--'}</span>
                       </span>
                    </td>
                    <td className="hidden sm:table-cell px-8 py-5 tabular-nums font-bold text-slate-700">
                      Kz{(p.salePrice || p.price || 0).toFixed(2)}
                    </td>
                    <td className="hidden lg:table-cell px-8 py-5">
                      {p.costPrice > 0 ? (
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded">
                          {((( (p.salePrice || p.price || 0) - p.costPrice) / p.costPrice) * 100).toFixed(0)}%
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-300">--</span>
                      )}
                    </td>
                    <td className="px-3 md:px-8 py-4 md:py-5 text-right">
                    <div className="flex items-center justify-end gap-0.5 md:gap-1">
                      <button 
                        onClick={() => openModal(p)}
                        className="p-1.5 md:p-2 text-slate-400 hover:text-brand-indigo hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <Edit2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
                      </button>
                      <button 
                         disabled={deletingId === p.id}
                         onClick={() => confirmDelete(p.id)}
                         className="p-1.5 md:p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                      >
                        {deletingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
          {filteredProducts.length === 0 && !loading && (
            <div className="py-24 text-center">
              <Package className="h-12 w-12 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-400 font-medium italic">Nenhum produto encontrado na base de dados.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal - Professional Styled */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="px-8 py-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">
                  {editingProduct ? 'Editar Registo' : 'Novo Registo'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-10 space-y-6">
                {error && <p className="text-red-600 text-xs font-bold bg-red-50 p-4 rounded-lg border border-red-100">{error}</p>}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Nome Completo</label>
                    <input 
                      type="text" required
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">SKU / Ref</label>
                    <input 
                      type="text" required
                      value={formData.sku}
                      onChange={e => setFormData({...formData, sku: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Categoria</label>
                    <input 
                      type="text"
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Custo de Compra (Kz)</label>
                    <input 
                      type="number" step="0.01" required
                      value={formData.costPrice}
                      onChange={e => setFormData({...formData, costPrice: parseFloat(e.target.value)})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Preço de Venda (Kz)</label>
                    <input 
                      type="number" step="0.01" required
                      value={formData.salePrice}
                      onChange={e => setFormData({...formData, salePrice: parseFloat(e.target.value)})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Localização (Armazém)</label>
                    <select 
                      value={formData.warehouseId}
                      onChange={e => setFormData({...formData, warehouseId: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm appearance-none"
                    >
                      <option value="">Selecione um local</option>
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Fornecedor</label>
                    <select 
                      value={formData.supplierId}
                      onChange={e => setFormData({...formData, supplierId: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm appearance-none"
                    >
                      <option value="">Selecione um fornecedor</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Mín. Alerta (Stock Baixo)</label>
                    <input 
                      type="number" required
                      value={formData.minStock}
                      onChange={e => setFormData({...formData, minStock: parseInt(e.target.value)})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 tracking-wider">Máx. Alerta (Excesso)</label>
                    <input 
                      type="number" required
                      value={formData.maxStock}
                      onChange={e => setFormData({...formData, maxStock: parseInt(e.target.value)})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo transition-all text-sm"
                    />
                  </div>
                </div>

                <div className="pt-6 flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border border-slate-200 rounded-lg hover:bg-slate-50 transition-all"
                  >
                    DESCARTAR
                  </button>
                  <button 
                    type="submit"
                    className="flex-[2] py-3 bg-brand-indigo text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                  >
                    {editingProduct ? 'GUARDAR ALTERAÇÕES' : 'CONFIRMAR CRIAÇÃO'}
                  </button>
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
      title="Eliminar Produto"
      message="Tem a certeza que deseja eliminar este produto? Esta ação não pode ser desfeita e removerá o artigo permanentemente do stock."
    />
    </div>
  );
}
