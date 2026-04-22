import { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc,
  doc,
  serverTimestamp,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { db, UserProfile, Product } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  QrCode, 
  CheckCircle2, 
  XCircle, 
  ArrowLeft,
  ChevronRight,
  Loader2,
  PackageCheck,
  ClipboardList,
  AlertTriangle,
  History
} from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { cn } from '../lib/utils';

interface Session {
  id: string;
  name: string;
  status: 'OPEN' | 'CLOSED';
}

interface ProgressRecord {
  id: string;
  attemptsCount: number;
  status: 'PENDING' | 'CORRECT' | 'DIVERGED';
  attemptsHistory: any[];
}

export default function StockCheck({ user }: { user: UserProfile }) {
  const [activeSessions, setActiveSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [step, setStep] = useState<'session' | 'search' | 'verify' | 'result'>('session');
  const [sku, setSku] = useState('');
  const [product, setProduct] = useState<Product | null>(null);
  const [progress, setProgress] = useState<ProgressRecord | null>(null);
  const [physicalQty, setPhysicalQty] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCheckResult, setLastCheckResult] = useState<{ status: string; attempts: number } | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  // Load Sessions
  useEffect(() => {
    const loadSessions = async () => {
      const q = query(collection(db, 'inventory_sessions'), where('status', '==', 'OPEN'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Session));
      setActiveSessions(data);
      if (data.length === 1) {
        setSelectedSession(data[0].id);
        setStep('search');
      }
    };
    loadSessions();
  }, []);

  // Scanner Hook
  useEffect(() => {
    let timer: any;
    if (showScanner) {
      timer = setTimeout(() => {
        try {
          const element = document.getElementById("reader");
          if (element) {
            scannerRef.current = new Html5QrcodeScanner(
              "reader",
              { fps: 10, qrbox: { width: 250, height: 250 } },
              false
            );
            scannerRef.current.render((decodedText) => {
              setSku(decodedText);
              setShowScanner(false);
              handleSearch(decodedText);
            }, () => {});
          }
        } catch (err) {
          console.error("Scanner init error:", err);
        }
      }, 300);
    }
    return () => {
      if (timer) clearTimeout(timer);
      if (scannerRef.current) scannerRef.current.clear().catch(() => {});
    };
  }, [showScanner]);

  const handleSearch = async (targetSku?: string) => {
    const searchSku = targetSku || sku;
    if (!searchSku || !selectedSession) return;

    setLoading(true);
    setError(null);
    try {
      // 1. Find Product
      const pq = query(collection(db, 'products'), where('sku', '==', searchSku));
      const pSnapshot = await getDocs(pq);

      if (pSnapshot.empty) {
        setError('Produto não encontrado. Verifique o código.');
        setLoading(false);
        return;
      }

      const prodData = { id: pSnapshot.docs[0].id, ...pSnapshot.docs[0].data() } as Product;
      setProduct(prodData);

      // 2. Load Progress for this session
      const progressId = `${selectedSession}_${prodData.id}`;
      const progressDoc = await getDoc(doc(db, 'inventory_progress', progressId));

      if (progressDoc.exists()) {
        const progData = { id: progressDoc.id, ...progressDoc.data() } as ProgressRecord;
        if (progData.status === 'CORRECT') {
          setError('Este produto já foi conferido com sucesso nesta sessão.');
          setLoading(false);
          return;
        }
        if (progData.status === 'DIVERGED') {
          setError('Produto bloqueado por divergência. Aguarde análise do gerente.');
          setLoading(false);
          return;
        }
        setProgress(progData);
      } else {
        setProgress({ 
          id: progressId, 
          attemptsCount: 0, 
          status: 'PENDING', 
          attemptsHistory: [] 
        });
      }
      setStep('verify');
    } catch (err) {
      setError('Erro ao carregar dados de conferência.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!product || !progress || physicalQty === '' || !selectedSession) return;

    setLoading(true);
    const qty = parseFloat(physicalQty);
    const isCorrect = qty === product.quantity;
    const newAttemptCount = progress.attemptsCount + 1;
    let finalStatus: 'PENDING' | 'CORRECT' | 'DIVERGED' = isCorrect ? 'CORRECT' : (newAttemptCount >= 3 ? 'DIVERGED' : 'PENDING');

    const attemptDetail = {
      qty,
      userId: user.uid,
      userName: user.name,
      timestamp: new Date().toISOString()
    };

    try {
      // Update Progress
      await setDoc(doc(db, 'inventory_progress', progress.id), {
        sessionId: selectedSession,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        status: finalStatus,
        attemptsCount: newAttemptCount,
        attemptsHistory: [...progress.attemptsHistory, attemptDetail],
        systemQtySnapshot: product.quantity,
        lastUpdatedBy: user.uid,
        lastTimestamp: serverTimestamp()
      }, { merge: true });

      // If Diverged, create dedicated record for Manager
      if (finalStatus === 'DIVERGED') {
        await addDoc(collection(db, 'divergencies'), {
          progressId: progress.id,
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          expectedQty: product.quantity,
          finalReportedQty: qty,
          status: 'PENDING',
          createdAt: serverTimestamp()
        });
      }

      setLastCheckResult({ status: finalStatus, attempts: newAttemptCount });
      setStep('result');
    } catch (err) {
      setError('Erro ao salvar conferência.');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep('search');
    setSku('');
    setProduct(null);
    setProgress(null);
    setPhysicalQty('');
    setLastCheckResult(null);
    setError(null);
  };

  return (
    <div className="max-w-md mx-auto space-y-6 pb-20">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-brand-indigo" />
          Conferência Profissional
        </h1>
        <p className="text-slate-500 text-sm">Controlo rigoroso e auditoria de stock.</p>
      </header>

      <AnimatePresence mode="wait">
        {step === 'session' && (
          <motion.div key="session" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-700">Selecione a Sessão Ativa</h3>
              {activeSessions.length === 0 ? (
                <div className="p-4 bg-amber-50 rounded-xl flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-900 font-medium">Nenhuma sessão de inventário aberta. Contacte o gerente.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeSessions.map(s => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedSession(s.id); setStep('search'); }}
                      className="w-full p-4 flex items-center justify-between bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all text-left"
                    >
                      <span className="font-bold text-slate-700">{s.name}</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {step === 'search' && (
          <motion.div key="search" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <button 
                onClick={() => setStep('session')}
                className="text-[10px] font-bold uppercase text-brand-indigo flex items-center gap-1"
              >
                <ArrowLeft className="h-3 w-3" /> Alterar Sessão
              </button>
              
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest block">Código / SKU</label>
                <div className="relative">
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Ex: PROD-001"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-xl text-lg font-bold focus:ring-2 focus:ring-brand-indigo/20 focus:border-brand-indigo outline-none transition-all"
                  />
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" />
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
                  <p className="text-xs font-bold text-red-600 leading-relaxed">{error}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setShowScanner(true)}
                  className="flex flex-col items-center justify-center p-6 bg-slate-50 border border-slate-200 rounded-2xl gap-3 hover:bg-slate-100 transition-all group"
                >
                  <div className="p-3 bg-white rounded-xl shadow-sm group-hover:scale-110 transition-transform">
                    <QrCode className="h-6 w-6 text-slate-600" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Scan</span>
                </button>

                <button
                  onClick={() => handleSearch()}
                  disabled={loading || !sku}
                  className="flex flex-col items-center justify-center p-6 bg-brand-indigo text-white rounded-2xl gap-3 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
                >
                  <div className="p-3 bg-white/10 rounded-xl">
                    {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <ChevronRight className="h-6 w-6" />}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest">Contar</span>
                </button>
              </div>
            </div>

            {showScanner && (
              <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-6">
                <button onClick={() => setShowScanner(false)} className="absolute top-6 right-6 text-white/60"><XCircle className="h-10 w-10" /></button>
                <div id="reader" className="w-full max-w-sm bg-white rounded-2xl overflow-hidden" />
              </div>
            )}
          </motion.div>
        )}

        {step === 'verify' && product && progress && (
          <motion.div key="verify" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('search')} className="flex items-center gap-2 text-slate-400 font-bold text-[10px] uppercase">
                <ArrowLeft className="h-4 w-4" /> Voltar
              </button>
              <div className="flex gap-1">
                {[1, 2, 3].map(i => (
                  <div key={i} className={cn(
                    "h-2 w-8 rounded-full transition-all",
                    i <= progress.attemptsCount ? "bg-red-500" : (i === progress.attemptsCount + 1 ? "bg-brand-indigo animate-pulse" : "bg-slate-200")
                  )} />
                ))}
              </div>
            </div>

            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-8">
              <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                <div className="h-12 w-12 bg-white rounded-lg flex items-center justify-center border border-slate-200"><PackageCheck className="h-6 w-6 text-brand-indigo" /></div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-800 truncate">{product.name}</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{product.sku}</p>
                </div>
              </div>

              <div className="space-y-4 text-center">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest block">
                    Tentativa {progress.attemptsCount + 1} de 3
                  </label>
                  <input
                    type="number"
                    autoFocus
                    inputMode="numeric"
                    value={physicalQty}
                    onChange={(e) => setPhysicalQty(e.target.value)}
                    placeholder="0"
                    className="w-full py-6 text-center text-5xl font-black text-brand-dark bg-slate-50 border-2 border-slate-200 rounded-3xl outline-none focus:border-brand-indigo transition-all"
                  />
                </div>
                <p className="text-[10px] text-red-500 font-bold uppercase tracking-wider">
                  {progress.attemptsCount > 0 && `Atenção: Já falhou ${progress.attemptsCount} vezes.`}
                </p>
              </div>

              <button
                onClick={handleVerify}
                disabled={loading || physicalQty === ''}
                className="w-full py-5 bg-brand-indigo text-white rounded-2xl text-xs font-bold uppercase tracking-widest shadow-xl shadow-indigo-100 disabled:opacity-50 flex items-center justify-center gap-3"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Confirmar Contagem'}
              </button>
            </div>
          </motion.div>
        )}

        {step === 'result' && lastCheckResult && (
          <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
            <div className={cn(
              "p-10 rounded-3xl border-2 text-center space-y-8",
              lastCheckResult.status === 'CORRECT' 
                ? "bg-emerald-50 border-emerald-100 text-emerald-900" 
                : (lastCheckResult.status === 'DIVERGED' ? "bg-red-50 border-red-100 text-red-900" : "bg-amber-50 border-amber-100 text-amber-900")
            )}>
              <div className="flex flex-col items-center gap-4">
                <div className={cn(
                  "h-20 w-20 rounded-3xl flex items-center justify-center shadow-lg",
                  lastCheckResult.status === 'CORRECT' ? "bg-emerald-500 text-white" : (lastCheckResult.status === 'DIVERGED' ? "bg-red-500 text-white" : "bg-amber-500 text-white")
                )}>
                  {lastCheckResult.status === 'CORRECT' ? <CheckCircle2 className="h-10 w-10" /> : <AlertTriangle className="h-10 w-10" />}
                </div>
                <div>
                  <h3 className="text-2xl font-black">
                    {lastCheckResult.status === 'CORRECT' ? 'Sucesso!' : (lastCheckResult.status === 'DIVERGED' ? 'Divergência Crítica' : 'Quase lá...')}
                  </h3>
                  <p className="text-[10px] uppercase font-bold tracking-widest opacity-60">
                    {lastCheckResult.status === 'CORRECT' ? 'Produto conferido corretamente' : (lastCheckResult.status === 'DIVERGED' ? 'Bloqueado para análise gerencial' : `Tentativa ${lastCheckResult.attempts} falhou`)}
                  </p>
                </div>
              </div>

              {lastCheckResult.status === 'PENDING' ? (
                <button onClick={() => { setStep('verify'); setPhysicalQty(''); setLastCheckResult(null); }} className="w-full py-4 bg-white border border-amber-200 rounded-xl text-xs font-bold uppercase tracking-widest transition-all text-amber-600">
                  Tentar Novamente
                </button>
              ) : (
                <button onClick={reset} className="w-full py-4 bg-white border border-slate-200 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-50 transition-all text-slate-600">
                  Próximo Produto
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
