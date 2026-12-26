import { useState, type FormEvent } from 'react';
import { BookOpen, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { LEGAL_AREAS } from '../data/legislation';
import type { LegalAreaId, LegislationItem } from '../types/legal';

interface LegislacionViewProps {
  items: LegislationItem[];
  onToggleRag: (id: string) => void;
  onImportLegislation: (item: LegislationItem) => void;
  onDeleteCustomLegislation: (id: string) => void;
}

export function LegislacionView({
  items,
  onToggleRag,
  onImportLegislation,
  onDeleteCustomLegislation,
}: LegislacionViewProps) {
  const [selectedArea, setSelectedArea] = useState<'todas' | LegalAreaId>('todas');
  const [search, setSearch] = useState('');
  const [onlyUnverified, setOnlyUnverified] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Import modal fields
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState<LegalAreaId>('constitucional');
  const [gazette, setGazette] = useState('');
  const [gazetteDate, setGazetteDate] = useState('');
  const [summary, setSummary] = useState('');
  const [fullText, setFullText] = useState('');

  const filtered = items.filter((item) => {
    if (selectedArea !== 'todas' && item.areaId !== selectedArea) return false;
    if (onlyUnverified && !item.needsVerification) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.shortTitle.toLowerCase().includes(q) ||
        item.areaLabel.toLowerCase().includes(q) ||
        (item.gazette ?? '').toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeRagCount = items.filter((i) => i.includeInRag).length;

  function handleImportSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !fullText.trim()) return;
    const areaMeta = LEGAL_AREAS.find((a) => a.id === areaId) ?? LEGAL_AREAS[0];
    const hasGazette = Boolean(gazette.trim());

    const newItem: LegislationItem = {
      id: `leg_custom_${Date.now().toString(36)}`,
      areaId,
      areaLabel: areaMeta.label,
      title: title.trim(),
      shortTitle: title.trim().slice(0, 32),
      gazette: hasGazette ? gazette.trim() : null,
      gazetteDate: gazetteDate.trim() || null,
      verified: hasGazette,
      needsVerification: !hasGazette,
      statusNote: hasGazette ? undefined : 'Texto importado sin número de Gaceta confirmado.',
      summary:
        summary.trim() ||
        'Texto normativo importado por el usuario para alimentar el contexto jurídico de consultas.',
      isCustom: true,
      fullText: fullText.trim().slice(0, 45000),
      includeInRag: true,
    };

    onImportLegislation(newItem);
    setTitle('');
    setGazette('');
    setGazetteDate('');
    setSummary('');
    setFullText('');
    setImportOpen(false);
  }

  return (
    <div className="min-h-[calc(100vh-57px)] bg-white">
      <div className="mx-auto max-w-[1220px] px-4 py-8 sm:px-8">
        {/* Encabezado */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#e4e7ec] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.04em] text-[#1b3a5c]">
              Biblioteca normativa · Venezuela
            </p>
            <h2 className="mt-1 font-serif text-[28px] font-normal text-[#141921]">
              Legislación y Gacetas Oficiales
            </h2>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#525d6d]">
              Doce materias organizadas con referencias verificadas a diciembre de 2026. Las normas
              sin Gaceta confirmada se marcan como «Verificar reforma» y nunca se inventan números.
              Activas en contexto RAG: <span className="font-semibold text-[#141921] tabular-nums">{activeRagCount}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#1b3a5c] px-4 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#152e4a]"
          >
            <Plus className="h-4 w-4" />
            Importar ley o Gaceta
          </button>
        </div>

        {/* Layout: 12 materias + listado */}
        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Selector de 12 materias */}
          <aside className="lg:col-span-3">
            <p className="mb-2.5 text-[12px] font-semibold text-[#525d6d]">
              12 Materias jurídicas
            </p>
            <nav aria-label="Materias jurídicas" className="space-y-0.5">
              <button
                type="button"
                onClick={() => setSelectedArea('todas')}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] transition-colors ${
                  selectedArea === 'todas'
                    ? 'bg-[#f6f7f8] font-semibold text-[#1b3a5c]'
                    : 'text-[#344054] hover:bg-[#f6f7f8]'
                }`}
              >
                <span>Todas las materias</span>
                <span className="tabular-nums text-[12px] text-[#667085]">{items.length}</span>
              </button>

              {LEGAL_AREAS.map((area) => {
                const count = items.filter((i) => i.areaId === area.id).length;
                const active = selectedArea === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => setSelectedArea(area.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-[13px] transition-colors ${
                      active
                        ? 'bg-[#f6f7f8] font-semibold text-[#1b3a5c]'
                        : 'text-[#344054] hover:bg-[#f6f7f8]'
                    }`}
                  >
                    <span className="truncate">{area.label}</span>
                    <span className="shrink-0 tabular-nums text-[12px] text-[#667085]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Listado */}
          <div className="lg:col-span-9">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por ley, código o número de Gaceta Oficial…"
                  aria-label="Buscar legislación"
                  className="w-full rounded-md border border-[#e4e7ec] bg-white py-2 pr-3 pl-9 text-[13.5px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-[13px] text-[#344054]">
                <input
                  type="checkbox"
                  checked={onlyUnverified}
                  onChange={(e) => setOnlyUnverified(e.target.checked)}
                  className="h-4 w-4 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                />
                Solo «Verificar reforma»
              </label>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-md border border-[#e4e7ec] bg-[#f6f7f8] px-6 py-12 text-center">
                <BookOpen className="mx-auto h-6 w-6 text-[#667085]" />
                <p className="mt-2 text-[14px] font-medium text-[#141921]">
                  No hay normas que coincidan con el filtro
                </p>
                <p className="mt-1 text-[13px] text-[#525d6d]">
                  Prueba otra materia o importa tu propio texto oficial de Gaceta.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#e4e7ec] rounded-md border border-[#e4e7ec] bg-white">
                {filtered.map((item) => (
                  <article key={item.id} className="p-5 transition-colors hover:bg-[#f6f7f8]/40">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#525d6d]">
                          <span>{item.areaLabel}</span>
                          <span aria-hidden="true">·</span>
                          {item.gazette ? (
                            <span className="font-medium text-[#1b3a5c] tabular-nums">
                              {item.gazette}
                              {item.gazetteDate ? `, ${item.gazetteDate}` : ''}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded border border-[#fecdca] bg-[#fef3f2] px-2 py-0.5 text-[11px] font-semibold text-[#b42318]">
                              Verificar reforma
                            </span>
                          )}
                          {item.isCustom && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-[#067647]">Importada por usuario</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-serif text-[18px] font-normal text-[#141921]">
                          {item.title}
                        </h3>

                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#344054]">
                          {item.summary}
                        </p>

                        {item.statusNote && (
                          <p className="mt-1.5 text-[12.5px] text-[#525d6d]">
                            Nota: {item.statusNote}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#344054] hover:bg-[#f6f7f8]">
                          <input
                            type="checkbox"
                            checked={item.includeInRag}
                            onChange={() => onToggleRag(item.id)}
                            className="h-3.5 w-3.5 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                          />
                          Usar en IA
                        </label>
                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomLegislation(item.id)}
                            aria-label={`Eliminar ${item.title}`}
                            className="rounded-md border border-[#e4e7ec] bg-white p-1.5 text-[#667085] hover:border-[#fecdca] hover:bg-[#fef3f2] hover:text-[#b42318]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Importar ley o Gaceta */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-law-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#132030]/45 p-4"
        >
          <form
            onSubmit={handleImportSubmit}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[#e4e7ec] bg-white shadow-lg"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
              <div>
                <h3 id="import-law-title" className="font-serif text-[18px] font-normal text-[#141921]">
                  Importar ley o Gaceta Oficial
                </h3>
                <p className="text-[12px] text-[#525d6d]">
                  El texto cargado alimentará directamente el contexto RAG de tus consultas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Cerrar ventana"
                className="rounded p-1.5 text-[#525d6d] hover:bg-[#e4e7ec]/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div>
                <label htmlFor="law-title" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                  Nombre de la norma o decreto
                </label>
                <input
                  id="law-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Providencia Administrativa SENIAT SNAT/2026/..."
                  className="w-full rounded-md border border-[#e4e7ec] px-3.5 py-2 text-[14px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="law-area" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                    Materia
                  </label>
                  <select
                    id="law-area"
                    value={areaId}
                    onChange={(e) => setAreaId(e.target.value as LegalAreaId)}
                    className="w-full rounded-md border border-[#e4e7ec] bg-white px-3 py-2 text-[13.5px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                  >
                    {LEGAL_AREAS.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="law-gazette" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                    Gaceta Oficial <span className="font-normal text-[#667085]">(opc.)</span>
                  </label>
                  <input
                    id="law-gazette"
                    type="text"
                    value={gazette}
                    onChange={(e) => setGazette(e.target.value)}
                    placeholder="G.O. N° ..."
                    className="w-full rounded-md border border-[#e4e7ec] px-3 py-2 text-[13.5px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="law-date" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                    Fecha <span className="font-normal text-[#667085]">(opc.)</span>
                  </label>
                  <input
                    id="law-date"
                    type="text"
                    value={gazetteDate}
                    onChange={(e) => setGazetteDate(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full rounded-md border border-[#e4e7ec] px-3 py-2 text-[13.5px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="law-summary" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                  Resumen breve <span className="font-normal text-[#667085]">(opcional)</span>
                </label>
                <input
                  id="law-summary"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Objeto principal de la norma o artículos clave"
                  className="w-full rounded-md border border-[#e4e7ec] px-3.5 py-2 text-[14px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="law-text" className="mb-1.5 block text-[13px] font-medium text-[#141921]">
                  Texto oficial o extracto de artículos
                </label>
                <textarea
                  id="law-text"
                  required
                  value={fullText}
                  onChange={(e) => setFullText(e.target.value)}
                  placeholder="Pega aquí el texto oficial de la ley, reforma o Gaceta..."
                  className="legal-prose min-h-[200px] w-full resize-y rounded-md border border-[#e4e7ec] p-3.5 text-[14px] text-[#141921] placeholder:font-sans placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-md border border-[#e4e7ec] bg-white px-4 py-2 text-[13px] font-medium text-[#141921] hover:bg-[#f2f4f7]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1b3a5c] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#152e4a]"
              >
                <Upload className="h-3.5 w-3.5" />
                Guardar en biblioteca RAG
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
