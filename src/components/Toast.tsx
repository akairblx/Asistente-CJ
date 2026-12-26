import { X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'error' | 'success';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'border-[#fecdca] bg-[#fef3f2] text-[#b42318]'
      : toast.tone === 'success'
        ? 'border-[#abefc6] bg-[#ecfdf3] text-[#067647]'
        : 'border-[#e4e7ec] bg-white text-[#141921]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-[112px] left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-start gap-3 rounded-md border px-4 py-2.5 text-sm shadow-sm transition-opacity duration-150 sm:max-w-md ${toneClass}`}
    >
      <p className="leading-snug">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar aviso"
        className="shrink-0 opacity-70 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
