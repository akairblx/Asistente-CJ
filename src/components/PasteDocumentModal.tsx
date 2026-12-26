import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';

interface PasteDocumentModalProps {
  open: boolean;
  onClose: () => void;
  onAttach: (name: string, content: string, triggerReview: boolean) => void;
}

export function PasteDocumentModal({ open, onClose, onAttach }: PasteDocumentModalProps) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [triggerReview, setTriggerReview] = useState(true);

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const docName = title.trim() || `Sentencia_Pegada_${new Date().toLocaleDateString('es-VE').replace(/\//g, '-')}.txt`;
    onAttach(docName, text.trim(), triggerReview);
    setTitle('');
    setText('');
    setTriggerReview(true);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#132030]/45 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[#e4e7ec] bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
          <div>
            <h3 id="paste-modal-title" className="font-serif text-[18px] font-normal text-[#141921]">
              Pegar sentencia o documento
            </h3>
            <p className="text-[12px] text-[#525d6d]">
              Adjunta texto completo o extractos de sentencias, demandas o contratos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="rounded p-1.5 text-[#525d6d] hover:bg-[#e4e7ec]/60 hover:text-[#141921]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div>
            <label
              htmlFor="paste-doc-title"
              className="mb-1.5 block text-[13px] font-medium text-[#141921]"
            >
              Nombre de referencia
            </label>
            <input
              id="paste-doc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Sentencia_Juzgado_Superior_Civil.txt"
              className="w-full rounded-md border border-[#e4e7ec] px-3.5 py-2 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
            />
          </div>

          <div className="flex flex-1 flex-col">
            <label
              htmlFor="paste-doc-content"
              className="mb-1.5 block text-[13px] font-medium text-[#141921]"
            >
              Texto de la sentencia o documento
            </label>
            <textarea
              id="paste-doc-content"
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Pega aquí el texto del fallo, cláusulas del contrato o escrito..."
              className="legal-prose min-h-[240px] w-full flex-1 resize-y rounded-md border border-[#e4e7ec] p-3.5 text-[14px] leading-relaxed text-[#141921] placeholder:font-sans placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#344054]">
            <input
              type="checkbox"
              checked={triggerReview}
              onChange={(e) => setTriggerReview(e.target.checked)}
              className="h-4 w-4 rounded border-[#d0d5dd] accent-[#1b3a5c]"
            />
            Iniciar revisión estructurada inmediatamente después de adjuntar
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#e4e7ec] bg-white px-4 py-2 text-[13px] font-medium text-[#141921] hover:bg-[#f2f4f7]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-md bg-[#1b3a5c] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#152e4a]"
          >
            Adjuntar documento
          </button>
        </div>
      </form>
    </div>
  );
}
