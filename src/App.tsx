/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, UserProfile } from './lib/firebase';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Movements from './pages/Movements';
import History from './pages/History';
import Reports from './pages/Reports';
import Suppliers from './pages/Suppliers';
import Intelligence from './pages/Intelligence';
import Warehouses from './pages/Warehouses';
import StockCheck from './pages/StockCheck';
import InventorySessions from './pages/InventorySessions';
import Divergences from './pages/Divergences';
import Navbar from './components/Navbar';
import ReloadPrompt from './components/ReloadPrompt';
import { Package, Search, LayoutDashboard, ArrowLeftRight, Clock, FileBarChart, BrainCircuit, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            setUser({ ...userDoc.data() as UserProfile, uid: firebaseUser.uid });
          } else {
            // Fallback if user document doesn't exist yet
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              role: 'conferente', // Default to new role
              name: firebaseUser.displayName || 'Usuário',
            });
          }
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error("Auth error:", err);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    // Safety timeout: stop loading after 8 seconds anyway
    const timeout = setTimeout(() => setLoading(false), 8000);

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-stone-50">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="h-12 w-12 border-4 border-stone-200 border-t-amber-600 rounded-full"
        />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="flex h-screen w-full bg-slate-100 overflow-hidden font-sans">
        <AnimatePresence mode="wait">
          {user ? (
            <>
              <Navbar user={user} />
              <div className="flex-1 flex flex-col min-h-0 bg-brand-bg relative">
                <header className="h-16 bg-white border-b border-slate-200 flex items-center px-4 md:px-10 justify-between shrink-0">
                  <div className="flex items-center gap-4 text-slate-400">
                    <div className="md:hidden w-10" /> {/* Spacer for menu toggle */}
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Package className="h-4 w-4 text-slate-300" />
                      </div>
                      <input 
                        type="text" 
                        placeholder="Pesquisar..." 
                        className="w-40 sm:w-64 md:w-80 pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-brand-indigo focus:border-brand-indigo transition-all"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
                      <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                  </div>
                </header>
                
                <main className="flex-1 overflow-y-auto p-4 md:p-10">
                  <Routes>
                    <Route path="/" element={<Dashboard user={user} />} />
                    <Route path="/produtos" element={<Products user={user} />} />
                    <Route path="/movimentacoes" element={<Movements user={user} />} />
                    <Route path="/historico" element={<History user={user} />} />
                    <Route path="/relatorios" element={<Reports user={user} />} />
                    <Route path="/fornecedores" element={<Suppliers user={user} />} />
                    <Route path="/inteligencia" element={<Intelligence user={user} />} />
                    <Route path="/armazens" element={<Warehouses user={user} />} />
                    <Route path="/conferencia" element={<StockCheck user={user} />} />
                    <Route path="/sessoes" element={<InventorySessions user={user} />} />
                    <Route path="/divergencias" element={<Divergences user={user} />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            </>
          ) : (
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          )}
        </AnimatePresence>
        <ReloadPrompt />
      </div>
    </BrowserRouter>
  );
}
