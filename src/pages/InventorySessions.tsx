import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp 
} from 'firebase/firestore';
import { db, UserProfile } from '../lib/firebase';
import { motion } from 'motion/react';
import { 
  Plus, 
  Play, 
  Archive, 
  Calendar,
  Box,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  User
} from 'lucide-react';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Session {
  id: string;
  name: string;
  status: 'OPEN' | 'CLOSED';
  createdAt: any;
  createdBy: string;
}

export default function InventorySessions({ user }: { user: UserProfile }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'inventory_sessions'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Session));
      setSessions(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      await addDoc(collection(db, 'inventory_sessions'), {
        name: newName,
        status: 'OPEN',
        createdBy: user.name,
        createdAt: serverTimestamp(),
      });
      setNewName('');
      setIsCreating(false);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const docRef = doc(db, 'inventory_sessions', id);
    await updateDoc(docRef, {
      status: currentStatus === 'OPEN' ? 'CLOSED' : 'OPEN'
    });
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('Tem a certeza que deseja eliminar esta sessão? Todos os dados associados poderão ser perdidos.');
    
    if (!confirmed) return;
    
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'inventory_sessions', id));
    } catch (err) {
      console.error("ERRO AO ELIMINAR:", err);
      alert("Erro ao eliminar a sessão. Verifique as permissões.");
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (createdAt: any) => {
    if (!createdAt) return 'A processar...';
    // Handle both Firestore Timestamp and JS Date
    const date = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
    return format(date, 'dd MMM yyyy', { locale: ptBR });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-indigo" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Sessões de Inventário</h1>
          <p className="text-slate-500">Controle e abertura de ciclos de auditoria.</p>
        </div>
        
        {user.role !== 'conferente' && (
          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-brand-indigo text-white rounded-xl font-bold text-sm hover:bg-brand-indigo/90 shadow-lg shadow-brand-indigo/20 transition-all"
          >
            <Plus className="h-4 w-4" />
            Nova Sessão
          </button>
        )}
      </header>

      {isCreating && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 bg-white rounded-2xl border-2 border-brand-indigo shadow-xl"
        >
          <form onSubmit={handleCreate} className="flex flex-col md:flex-row gap-4">
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: Auditoria Geral 2024 - Q2"
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-indigo/20 outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-6 py-3 text-slate-500 font-bold text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-8 py-3 bg-brand-indigo text-white rounded-xl font-bold text-sm"
              >
                Criar
              </button>
            </div>
          </form>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sessions.map((session) => (
          <div 
            key={session.id}
            className={cn(
              "p-6 rounded-2xl border transition-all space-y-4 relative group",
              session.status === 'OPEN' 
                ? "bg-white border-slate-200 shadow-sm" 
                : "bg-slate-50 border-slate-100 opacity-75"
            )}
          >
            {user.role !== 'conferente' && (
              <button
                type="button"
                disabled={deletingId === session.id}
                onClick={(e) => {
                  e.stopPropagation(); // Prevent card events
                  handleDelete(session.id);
                }}
                className={cn(
                  "absolute top-4 right-4 p-2.5 rounded-xl transition-all z-20",
                  "bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-100 hover:bg-red-50 hover:shadow-sm",
                  "md:opacity-0 md:group-hover:opacity-100 opacity-100" // Always visible on mobile
                )}
                title="Eliminar Sessão"
              >
                {deletingId === session.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            )}

            <div className="flex items-start justify-between pr-8">
              <div className="space-y-1">
                <span className={cn(
                  "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest",
                  session.status === 'OPEN' ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
                )}>
                  {session.status === 'OPEN' ? 'Ativa' : 'Arquivada'}
                </span>
                <h3 className="font-bold text-slate-800 text-lg leading-tight">{session.name}</h3>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
              <div className="flex items-center gap-1.5 line-clamp-1">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                {formatDate(session.createdAt)}
              </div>
              <span className="shrink-0">•</span>
              <div className="flex items-center gap-1.5 truncate">
                <User className="h-3.5 w-3.5 shrink-0" />
                {session.createdBy}
              </div>
            </div>

            <div className="pt-4 flex gap-2">
              {user.role !== 'conferente' && (
                <button 
                  onClick={() => toggleStatus(session.id, session.status)}
                  className={cn(
                    "flex-1 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all inline-flex items-center justify-center gap-2",
                    session.status === 'OPEN' 
                      ? "bg-slate-100 text-slate-600 hover:bg-slate-200" 
                      : "bg-brand-indigo text-white hover:bg-brand-indigo/90"
                  )}
                >
                  {session.status === 'OPEN' ? (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Encerrar Sessão
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Reabrir Sessão
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
