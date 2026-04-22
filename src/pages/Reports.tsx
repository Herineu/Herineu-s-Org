import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { db, UserProfile, Product, Movement } from '../lib/firebase';
import { motion } from 'motion/react';
import { 
  FileText, 
  Download, 
  TrendingUp, 
  TrendingDown, 
  Calendar as CalendarIcon,
  Filter,
  BarChart3
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import * as XLSX from 'xlsx';

interface ReportsProps {
  user: UserProfile;
}

export default function Reports({ user }: ReportsProps) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [dateRange, setDateRange] = useState({
    start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    end: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });

  useEffect(() => {
    setIsMounted(true);
    // Carregar produtos para referências
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    });

    // Carregar movimentações
    const q = query(collection(db, 'movements'), orderBy('timestamp', 'desc'));
    const unsubMovements = onSnapshot(q, (snapshot) => {
      setMovements(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Movement)));
      setLoading(false);
    });

    return () => {
      unsubProducts();
      unsubMovements();
    };
  }, []);

  const filteredMovements = movements.filter(m => {
    if (!m.timestamp) return false;
    const moveDate = new Date(m.timestamp.seconds * 1000);
    // Definir início do dia para start e fim do dia para end
    const start = new Date(dateRange.start + 'T00:00:00');
    const end = new Date(dateRange.end + 'T23:59:59');
    return moveDate >= start && moveDate <= end;
  });

  const stats = {
    entries: filteredMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0),
    exits: filteredMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0),
    mostMoved: products.map(p => ({
      name: p.name,
      total: movements.filter(m => m.productId === p.id).reduce((acc, m) => acc + m.quantity, 0)
    })).sort((a, b) => b.total - a.total).slice(0, 5)
  };

  const chartData = [
    { name: 'Entradas', quantidade: stats.entries, fill: '#10b981' },
    { name: 'Saídas', quantidade: stats.exits, fill: '#ef4444' }
  ];

  const handleExport = () => {
    console.log("Exportar Excel clicado - Iniciando processo");
    
    if (filteredMovements.length === 0) {
      console.warn("Exportação abortada: Nenhum dado filtrado no período");
      alert('Não existem dados para exportar no período selecionado.');
      return;
    }

    try {
      console.log("A preparar dados para XLSX...", filteredMovements.length, "registos encontrados");
      // Preparar os dados para o Excel com cabeçalhos em português e formatação adequada
      const dataToExport = filteredMovements.map(m => ({
        'Data/Hora': m.timestamp ? format(new Date(m.timestamp.seconds * 1000), 'dd/MM/yyyy HH:mm', { locale: ptBR }) : 'N/A',
        'Artigo': m.productName,
        'Operação': m.type === 'IN' ? 'Entrada' : 'Saída',
        'Qtd': m.quantity,
        'Preço Unit. (Kz)': m.price || 0,
        'Total (Kz)': (m.price || 0) * m.quantity,
        'Utilizador': m.userName,
        'Referência/Nota': m.note || ''
      }));

      console.log("A gerar Workbook...");
      // Criar a worksheet a partir do JSON
      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      
      // Definir larguras das colunas para melhor legibilidade
      const wscols = [
        { wch: 20 }, // Data
        { wch: 30 }, // Artigo
        { wch: 12 }, // Operação
        { wch: 8 },  // Qtd
        { wch: 15 }, // Preço
        { wch: 15 }, // Total
        { wch: 20 }, // Utilizador
        { wch: 40 }  // Nota
      ];
      worksheet['!cols'] = wscols;

      // Criar o workbook e anexar a worksheet
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Movimentações');

      console.log("A disparar download do ficheiro XLSX");
      // Exportar o ficheiro
      XLSX.writeFile(workbook, `Relatorio_Desempenho_${dateRange.start}_${dateRange.end}.xlsx`);
    } catch (err) {
      console.error("Erro crítico na exportação Excel:", err);
      alert("Ocorreu um erro ao gerar o ficheiro Excel.");
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Relatórios de Desempenho</h1>
          <p className="text-slate-500 text-sm mt-1">Analise fluxos de stock e produtividade por período.</p>
        </div>
        <button 
          type="button"
          onClick={handleExport}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-all shadow-sm font-bold text-xs uppercase tracking-widest"
        >
          <Download className="h-4 w-4" />
          Exportar Excel
        </button>
      </header>

      {/* Date Filter Bar */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-6">
        <div className="flex items-center gap-3 text-slate-400">
          <Filter className="h-4 w-4" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Filtrar Período:</span>
        </div>
        <div className="flex items-center gap-4 flex-1 w-full">
          <input 
            type="date" 
            value={dateRange.start}
            onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
            className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-brand-indigo/20"
          />
          <span className="text-slate-300">até</span>
          <input 
            type="date" 
            value={dateRange.end}
            onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
            className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-brand-indigo/20"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* KPI Cards */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm border-l-4 border-l-emerald-500">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Entradas</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-slate-800 tabular-nums">{stats.entries} <span className="text-xs font-normal text-slate-400">unidades</span></div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm border-l-4 border-l-red-500">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Saídas</span>
              <TrendingDown className="h-4 w-4 text-red-500" />
            </div>
            <div className="text-2xl font-bold text-slate-800 tabular-nums">{stats.exits} <span className="text-xs font-normal text-slate-400">unidades</span></div>
          </div>

          <div className="bg-slate-900 p-6 rounded-xl shadow-xl shadow-slate-200">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Top 5 Mais Movimentados</h3>
            <div className="space-y-4">
              {stats.mostMoved.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0">
                  <span className="text-sm text-white/90 truncate mr-4">{item.name}</span>
                  <span className="text-sm font-bold text-brand-indigo">{item.total}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Charts and Tables */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm">
             <h3 className="text-sm font-bold text-slate-800 mb-8 flex items-center gap-2">
               <BarChart3 className="h-4 w-4 text-brand-indigo" />
               Volume de Operações no Período
             </h3>
             <div className="h-[350px] w-full">
               {isMounted && (
                 <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip 
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      />
                      <Bar dataKey="quantidade" radius={[4, 4, 0, 0]} barSize={60} />
                    </BarChart>
                 </ResponsiveContainer>
               )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
