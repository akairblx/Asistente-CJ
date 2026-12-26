import { Check, Copy, Download, FileEdit, FileText, Printer } from 'lucide-react';
import { useState } from 'react';
import type { GeneratedDocument } from '../types/legal';
import {
  copyToClipboard,
  downloadTextFile,
  downloadWordDoc,
  printLegalDocument,
} from '../utils/exportDoc';
import { formatShortDate } from '../utils/validation';

interface GeneratedDocCardProps {
  document: GeneratedDocument;
  onSelectVersion: (versionNumber: number) => void;
  onOpenEditor: () => void;
  onNotify: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

export function GeneratedDocCard({
  document: doc,
  onSelectVersion,
  onOpenEditor,
  onNotify,
}: GeneratedDocCardProps) {
  const [copied, setCopied] = useState(false);

  const currentVersion =
    doc.versions.find((v) => v.versionNumber === doc.activeVersion) ??
    doc.versions[doc.versions.length - 1];

  if (!currentVersion) return null;

  async function handleCopy() {
    const ok = await copyToClipboard(currentVersion.content);
    if (ok) {
      setCopied(true);
      onNotify(`${currentVersion.label} copiada al portapapeles.`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } else {
      onNotify('No se pudo copiar automáticamente al portapapeles.', 'error');
    }
  }

  return (
    <section
      aria-label="Documento generado"
      className="mt-5 overflow-hidden rounded-md border border-[#e4e7ec] bg-white"
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#1b3a5c]">
            DOCUMENTO GENERADO
          </p>
          <h4 className="mt-0.5 font-serif text-[18px] font-normal text-[#141921]">
            {doc.title}
          </h4>
          <p className="mt-0.5 text-[12px] text-[#525d6d]">
            {doc.documentType}
            {doc.regime ? ` · Régimen ${doc.regime}` : ''}
          </p>
        </div>

        {/* Selector de versiones */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Versiones del documento">
          {doc.versions.map((ver) => {
            const active = ver.versionNumber === currentVersion.versionNumber;
            return (
              <button
                key={ver.versionNumber}
                type="button"
                onClick={() => onSelectVersion(ver.versionNumber)}
                className={`whitespace-nowrap rounded-[4px] border px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${
                  active
                    ? 'border-[#1b3a5c] bg-[#1b3a5c] text-white'
                    : 'border-[#e4e7ec] bg-white text-[#525d6d] hover:text-[#141921]'
                }`}
              >
                {ver.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Nota de cambios */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e7ec] bg-white px-5 py-2.5 text-[12.5px] text-[#525d6d]">
        <p>
          <span className="font-semibold text-[#141921]">Nota de cambios: </span>
          {currentVersion.changeNote}
        </p>
        <span className="shrink-0 tabular-nums text-[#667085]">
          {formatShortDate(currentVersion.createdAt)}
        </span>
      </div>

      {/* Cuerpo legal en serif */}
      <div className="max-h-[460px] overflow-y-auto px-6 py-6 sm:px-8">
        <div className="legal-prose whitespace-pre-wrap text-[14.5px] text-[#141921]">
          {currentVersion.content}
        </div>
      </div>

      {/* Barra de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e7ec] bg-[#f6f7f8] px-4 py-3">
        <button
          type="button"
          onClick={onOpenEditor}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1b3a5c] px-3.5 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#152e4a]"
        >
          <FileEdit className="h-3.5 w-3.5" />
          Editar y versionar
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-3 py-2 text-[12.5px] font-medium text-[#141921] transition-colors hover:bg-[#f2f4f7]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#067647]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>

          <button
            type="button"
            onClick={() => {
              downloadWordDoc(doc.title, currentVersion.content, currentVersion.label);
              onNotify(`Se descargó ${doc.title} (${currentVersion.label}) en formato Word (.doc).`, 'success');
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-3 py-2 text-[12.5px] font-medium text-[#141921] transition-colors hover:bg-[#f2f4f7]"
          >
            <Download className="h-3.5 w-3.5" />
            Word (.doc)
          </button>

          <button
            type="button"
            onClick={() => {
              downloadTextFile(doc.title, currentVersion.content);
              onNotify(`Se descargó ${doc.title} en formato .txt.`, 'success');
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-3 py-2 text-[12.5px] font-medium text-[#141921] transition-colors hover:bg-[#f2f4f7]"
          >
            <FileText className="h-3.5 w-3.5" />
            .txt
          </button>

          <button
            type="button"
            onClick={() => printLegalDocument(doc.title, currentVersion.content, currentVersion.label)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-3 py-2 text-[12.5px] font-medium text-[#141921] transition-colors hover:bg-[#f2f4f7]"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>
    </section>
  );
}
