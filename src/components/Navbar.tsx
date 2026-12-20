import { useEffect, useState } from 'react';
import type { AppView } from '../types/wedding';
import { AppIcon } from './AppIcon';

interface NavbarProps {
  coupleNames?: string;
  onNavigate: (view: AppView) => void;
}

export function Navbar({ coupleNames = 'Alison & Luis', onNavigate }: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const scrollToSection = (id: string) => {
    setDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-light-surface/95 backdrop-blur-xs border-b border-light-secondary-container">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-lg py-3 md:py-3.5 flex items-center justify-between gap-gutter-md">
          <a
            href="#portada"
            className="font-display text-display-md-mobile md:text-display-md text-light-primary leading-none whitespace-nowrap shrink-0"
          >
            <span className="md:hidden">A &amp; L</span>
            <span className="hidden md:inline">{coupleNames}</span>
          </a>

          {/* Navegación escritorio */}
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-gutter-lg">
            <a
              href="#cuenta-regresiva"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap shrink-0"
            >
              Cuenta regresiva
            </a>
            <a
              href="#ceremonia"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap shrink-0"
            >
              Ceremonia
            </a>
            <a
              href="#recepcion"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap shrink-0"
            >
              Recepción
            </a>
            <a
              href="#rsvp"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap shrink-0"
            >
              Asistencia
            </a>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="px-4 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-secondary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Galería
            </button>
          </nav>

          {/* Navegación móvil compacta */}
          <nav aria-label="Navegación rápida" className="flex md:hidden items-center gap-gutter-sm">
            <a
              href="#ceremonia"
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary px-2 py-1 rounded-full whitespace-nowrap"
            >
              Detalles
            </a>
            <a
              href="#rsvp"
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary px-2 py-1 rounded-full whitespace-nowrap"
            >
              Asistencia
            </a>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="font-label text-label-sm bg-light-secondary-container text-light-on-secondary-container px-3 py-1 rounded-full whitespace-nowrap cursor-pointer"
            >
              Galería
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menú"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-primary cursor-pointer"
            >
              <AppIcon name="menu" className="w-[18px] h-[18px]" />
            </button>
          </nav>
        </div>
      </header>

      {/* Drawer móvil */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-negro-suave/50 backdrop-blur-xs md:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="rounded-l-xl bg-light-surface p-gutter-lg max-w-xs w-full shadow-lg min-h-screen flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between mb-gutter-lg pb-gutter-sm border-b border-light-outline-variant">
              <h2 id="drawer-title" className="font-display text-display-md-mobile text-light-primary">
                Alison &amp; Luis
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar menú"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-primary cursor-pointer"
              >
                <AppIcon name="close" className="w-[18px] h-[18px]" />
              </button>
            </header>
            <nav className="flex flex-col gap-gutter-sm">
              {[
                { id: 'portada', label: 'Portada' },
                { id: 'cuenta-regresiva', label: 'Cuenta regresiva' },
                { id: 'ceremonia', label: 'Nuestra Ceremonia' },
                { id: 'recepcion', label: 'Nuestra Recepción' },
                { id: 'mensaje', label: 'Mensaje especial' },
                { id: 'rsvp', label: 'Confirmar asistencia' },
                { id: 'galeria', label: 'Galería colaborativa' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="text-left font-body text-body-md text-light-on-surface py-2 px-3 rounded-lg hover:bg-light-surface-container cursor-pointer"
                >
                  {item.label}
                </button>
              ))}

              <div className="pt-gutter-md mt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onNavigate('gallery');
                  }}
                  className="inline-flex items-center gap-gutter-sm font-label text-label-lg text-light-primary py-2.5 px-3 rounded-lg bg-light-secondary-container cursor-pointer"
                >
                  <AppIcon name="photo_library" className="w-[18px] h-[18px]" />
                  <span>Página de galería</span>
                </button>
              </div>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
