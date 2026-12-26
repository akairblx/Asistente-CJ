import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { GeneratedDocument } from '../types/legal';

interface DocumentEditorModalProps {
  document: GeneratedDocument | null;
  onClose: () => void;
  onSaveVersion: (docId: string, content: string, changeNote: string) => void;
}

export function DocumentEditorModal({
  document: doc,
  onClose,
  onSaveVersion,
}: DocumentEditorModalProps) {
  const activeVer = doc
    ? doc.versions.find((v) => v.versionNumber === doc.activeVersion) ??
      doc.versions[doc.versions.length - 1]
    : null;

  const [content, setContent] = useState(activeVer?.content ?? '');
  const [changeNote, setChangeNote] = useState('');

  useEffect(() => {
    if (activeVer) {
      setContent(activeVer.content);
      setChangeNote('');
    }
  }, [doc?.id, activeVer?.versionNumber]);

  if (!doc || !activeVer) return null;

  const nextVersionNumber = Math.max(...doc.versions.map((v) => v.versionNumber)) + 1;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!doc || !content.trim()) return;
    const note =
      changeNote.trim() || `Revisión editorial guardada como Versión ${nextVersionNumber}.`;
    onSaveVersion(doc.id, content, note);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#132030]/45 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-[#e4e7ec] bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[#1b3a5c]">
              EDITOR DE ESCRITO · NUEVA VERSIÓN {nextVersionNumber}
            </p>
            <h3
              id="editor-modal-title"
              className="truncate font-serif text-[18px] font-normal text-[#141921]"
            >
              {doc.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="rounded p-1.5 text-[#525d6d] hover:bg-[#e4e7ec]/60 hover:text-[#141921]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div>
            <label
              htmlFor="editor-change-note"
              className="mb-1.5 block text-[13px] font-medium text-[#141921]"
            >
              Nota de cambios <span className="font-normal text-[#667085]">(para el historial de versiones)</span>
            </label>
            <input
              id="editor-change-note"
              type="text"
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="Ej. Ajustados linderos, cita de Gaceta Oficial y petitorio subsidiario."
              className="w-full rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <label
              htmlFor="editor-content"
              className="mb-1.5 block text-[13px] font-medium text-[#141921]"
            >
              Texto del escrito
            </label>
            <textarea
              id="editor-content"
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="legal-prose min-h-[340px] w-full flex-1 resize-y rounded-md border border-[#e4e7ec] bg-white p-4 text-[14.5px] leading-relaxed text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
          <p className="hidden text-[12px] text-[#667085] sm:block">
            La versión anterior ({activeVer.label}) se conserva intacta en el historial.
          </p>
          <div className="ml-auto flex items-center gap-2">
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
              Guardar como Versión {nextVersionNumber}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
