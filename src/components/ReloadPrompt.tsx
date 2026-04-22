import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export default function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('SW Registered: ' + r);
    },
    onRegisterError(error) {
      console.log('SW registration error', error);
    },
  });

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  if (!offlineReady && !needRefresh) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] p-4 bg-white border border-slate-200 rounded-xl shadow-2xl animate-in slide-in-from-bottom-5">
      <div className="mb-4">
        {offlineReady ? (
          <span className="text-sm font-medium text-slate-800">Aplicação pronta para uso offline!</span>
        ) : (
          <span className="text-sm font-medium text-slate-800">Nova versão disponível. Deseja atualizar?</span>
        )}
      </div>
      <div className="flex gap-4">
        {needRefresh && (
          <button
            onClick={() => updateServiceWorker(true)}
            className="px-4 py-2 bg-brand-indigo text-white text-xs font-bold rounded-lg hover:bg-brand-slate transition-colors"
          >
            Atualizar
          </button>
        )}
        <button
          onClick={() => close()}
          className="px-4 py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-lg hover:bg-slate-200 transition-colors"
        >
          Fechar
        </button>
      </div>
    </div>
  );
}
