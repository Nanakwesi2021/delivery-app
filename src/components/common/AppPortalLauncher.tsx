import React, { useEffect, useState } from 'react';
import { ShoppingBag, ChefHat, Bike, LayoutDashboard, ExternalLink, X, Grid, Smartphone } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AppPortalLauncher: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { role, isDeviceFrame, setIsDeviceFrame } = useApp();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const apps = [
    {
      id: 'customer',
      title: 'Customer Mobile App',
      url: '/?app=customer',
      icon: <ShoppingBag className="w-5 h-5 text-black" />,
      desc: 'Browse menu, order, MoMo checkout, live order tracking.',
      bg: 'bg-white border-neutral-200'
    },
    {
      id: 'kitchen',
      title: 'Kitchen KDS Tablet App',
      url: '/?app=kitchen',
      icon: <ChefHat className="w-5 h-5 text-black" />,
      desc: 'New orders queue, prep timers, item checklists, dispatch.',
      bg: 'bg-[#F6F6F6] border-neutral-200'
    },
    {
      id: 'driver',
      title: 'Driver Mobile App',
      url: '/?app=driver',
      icon: <Bike className="w-5 h-5 text-white" />,
      desc: 'Online toggle, 30s job offer modal, GPS turn-by-turn navigation.',
      bg: 'bg-black text-white border-neutral-800'
    },
    {
      id: 'admin',
      title: 'Admin Operations Hub',
      url: '/?app=admin',
      icon: <LayoutDashboard className="w-5 h-5 text-black" />,
      desc: 'Live revenue GMV, fleet status, menu manager, order overrides.',
      bg: 'bg-white border-neutral-200'
    }
  ];

  return (
    <>
      {/* Floating launcher trigger at bottom right */}
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
        {!isDeviceFrame && role !== 'admin' && (
          <button
            type="button"
            onClick={() => setIsDeviceFrame(true)}
            className="bg-black text-white hover:bg-neutral-800 p-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-white/20 active:scale-95 transition-transform"
          >
            <Smartphone className="w-4 h-4" aria-hidden />
            <span className="text-xs font-bold">Device view</span>
          </button>
        )}
        <button
          type="button"
          aria-label="Open multi-app switcher"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="bg-black text-white hover:bg-neutral-800 p-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-white/20 active:scale-95 transition-transform"
          title="Open App Portal (Launch independent apps in new tabs)"
        >
          <Grid className="w-4 h-4 text-[#06C167]" />
          <span className="text-xs font-bold hidden sm:inline">Multi-App Switcher</span>
        </button>
      </div>

      {/* Modal Dialog for Launching Apps */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={(e) => e.target === e.currentTarget && setIsOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="FreshBite Multi-App Suite" className="bg-white rounded-[20px] max-w-lg w-full p-6 space-y-4 shadow-2xl border border-neutral-200 animate-scaleIn">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-black">FreshBite Multi-App Suite</h3>
                <p className="text-xs text-neutral-500">
                  Each app is fully isolated and communicates in real-time across tabs!
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setIsOpen(false)}
                className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-black hover:bg-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {apps.map((app) => (
                <div
                  key={app.id}
                  className={`p-4 rounded-[12px] border ${app.bg} flex flex-col justify-between space-y-3`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-[8px] bg-white/20 backdrop-blur-xs">
                        {app.icon}
                      </div>
                      {role === app.id && (
                        <span className="text-[10px] font-bold bg-[#06C167] text-black px-2 py-0.5 rounded-full">
                          Current Tab
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-extrabold">{app.title}</h4>
                    <p className="text-[11px] opacity-75 leading-tight">{app.desc}</p>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 bg-black text-white text-center font-bold py-2 rounded-[6px] text-xs flex items-center justify-center gap-1 hover:bg-neutral-800"
                    >
                      <span>Open New Window</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-neutral-50 p-3 rounded-[10px] border border-neutral-200 text-[11px] text-neutral-600 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#06C167] animate-pulse shrink-0" />
              <span>
                <strong>Cross-Tab Sync Active:</strong> Changes made in Kitchen or Driver tabs reflect immediately on Customer live tracking and Admin dashboard.
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
