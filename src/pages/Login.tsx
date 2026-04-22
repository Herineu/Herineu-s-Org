import React, { useState } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { motion } from 'motion/react';
import { Lock, Mail, Loader2, AlertCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      // Check if profile exists, if not create one
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          name: user.displayName || user.email?.split('@')[0],
          role: 'admin', // First users get admin
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err: any) {
      console.error(err);
      setError('Falha na autenticação com Google. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (password.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      setLoading(false);
      return;
    }

    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          email,
          name: email.split('@')[0],
          role: 'admin',
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err: any) {
      console.error(err.code);
      if (err.code === 'auth/operation-not-allowed') {
        setError('O login com email não está ativado. Por favor, use "Entrar com Google".');
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Email ou palavra-passe incorretos.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('Este email já está registado.');
      } else {
        setError('Ocorreu um erro no acesso. Tente o Login com Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-bg p-4 flex-col gap-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-white p-10 rounded-xl shadow-2xl shadow-indigo-900/5 border border-slate-200"
      >
        <div className="text-center mb-10">
          <div className="h-12 w-12 bg-brand-indigo rounded-lg flex items-center justify-center text-white font-bold text-xl mx-auto mb-4">
            <div className="h-6 w-6 bg-white rounded-sm" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">StockPro</h1>
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mt-1">Acesso ao Painel</p>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 bg-red-50 border border-red-100 text-red-700 rounded-lg flex items-center gap-3 text-xs font-bold"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </motion.div>
        )}

        <form onSubmit={handleAuth} className="space-y-5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 px-1 tracking-wider">Email Empresarial</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-indigo/10 focus:border-brand-indigo outline-none transition-all placeholder:text-slate-300 text-sm"
                placeholder="nome@empresa.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5 px-1 tracking-wider">Chave de Segurança</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-indigo/10 focus:border-brand-indigo outline-none transition-all placeholder:text-slate-300 text-sm"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-brand-indigo hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100 disabled:opacity-70 mt-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'login' ? 'Autenticar' : 'Criar Credenciais'}
          </button>
        </form>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
          <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest leading-none bg-white px-4 text-slate-300">OU ACESSO RÁPIDO</div>
        </div>

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-widest rounded-lg transition-all flex items-center justify-center gap-3 shadow-sm disabled:opacity-70"
        >
          <img src="https://www.google.com/favicon.ico" className="h-4 w-4" alt="" />
          Entrar com Google
        </button>

        <div className="mt-10 pt-8 border-t border-slate-100 text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {mode === 'login' ? (
            <p>Novo por aqui? <button onClick={() => setMode('register')} className="text-brand-indigo hover:underline">Solicitar Acesso</button></p>
          ) : (
            <p>Possui credenciais? <button onClick={() => setMode('login')} className="text-brand-indigo hover:underline">Voltar ao Login</button></p>
          )}
        </div>
      </motion.div>
      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">SISTEMA DE GESTÃO DE INVENTÁRIO PRO v1.0</p>
    </div>
  );
}
