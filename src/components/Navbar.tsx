import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  ArrowLeftRight, 
  History, 
  LogOut,
  FileBarChart,
  Users,
  BrainCircuit,
  Building2,
  Menu,
  X,
  ClipboardCheck,
  AlertTriangle,
  PlayCircle
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth, UserProfile } from '../lib/firebase';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect } from 'react';

interface NavbarProps {
  user: UserProfile;
}

export default function Navbar({ user }: NavbarProps) {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const isGerente = user.role === 'gerente' || user.role === 'admin' || user.role === 'operador';

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Produtos', path: '/produtos', icon: Package },
    { name: 'Conferência', path: '/conferencia', icon: ClipboardCheck },
    ...(isGerente ? [
      { name: 'Sessões', path: '/sessoes', icon: PlayCircle },
      { name: 'Divergências', path: '/divergencias', icon: AlertTriangle },
    ] : []),
    { name: 'Movimentações', path: '/movimentacoes', icon: ArrowLeftRight },
    { name: 'Relatórios', path: '/relatorios', icon: FileBarChart },
    { name: 'Inteligência', path: '/inteligencia', icon: BrainCircuit },
    { name: 'Armazéns', path: '/armazens', icon: Building2 },
    { name: 'Fornecedores', path: '/fornecedores', icon: Users },
    { name: 'Histórico', path: '/historico', icon: History },
  ];

  const handleLogout = async () => {
    await signOut(auth);
  };

  // Close menu on navigation
  useEffect(() => {
    setIsOpen(false);
  }, [location]);

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        onClick={() => setIsOpen(true)}
        className="md:hidden fixed top-4 left-4 z-[60] p-2 bg-brand-dark text-white rounded-lg shadow-lg"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="md:hidden fixed inset-0 bg-black/50 z-[70] backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <nav className={cn(
        "fixed md:sticky top-0 left-0 bottom-0 z-[80] md:z-50 w-64 md:w-60 bg-brand-dark text-white flex flex-col h-screen transition-transform duration-300 ease-in-out shrink-0 overflow-y-auto",
        isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="p-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2 tracking-tight">
              <div className="h-8 w-8 bg-brand-indigo rounded flex items-center justify-center text-white">
                <div className="h-4 w-4 bg-white rounded-sm" />
              </div>
              StockPro
            </h1>
            <div className="text-[10px] text-brand-gray mt-1 uppercase tracking-widest font-semibold px-0.5">Gestão de Inventário</div>
          </div>
          <button onClick={() => setIsOpen(false)} className="md:hidden text-brand-gray hover:text-white">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 py-2 space-y-0.5">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-8 py-3.5 transition-all text-sm font-medium",
                  isActive 
                    ? "bg-brand-slate text-white border-l-4 border-brand-indigo" 
                    : "text-brand-gray hover:text-white hover:bg-white/5"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </div>

        <div className="p-6 border-t border-white/10 mt-auto">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-brand-slate flex items-center justify-center text-brand-gray font-bold border border-white/5 uppercase">
              {user.name.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">{user.name}</p>
              <p className="text-xs text-brand-gray capitalize">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-6 flex items-center gap-2 text-xs font-semibold text-brand-gray hover:text-white uppercase tracking-wider group transition-colors w-full"
          >
            <LogOut className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
            Sair
          </button>
        </div>
      </nav>
    </>
  );
}
