import { useState } from 'react';
import { FileEdit } from 'lucide-react';
import type { DocumentReview, RiskLevel } from '../types/legal';
import { countFindingsByRisk, filterFindingsByRisk } from '../utils/validation';

interface DocumentReviewCardProps {
  review: DocumentReview;
  onDraftRecourse: (templateId?: string, recourseTitle?: string, reviewContext?: string) => void;
}

const RISK_META: Record<
  RiskLevel,
  { label: string; badgeClass: string }
> = {
  alto: {
    label: 'Riesgo alto',
    badgeClass: 'bg-[#fef3f2] border border-[#fecdca] text-[#b42318]',
  },
  medio: {
    label: 'Riesgo medio',
    badgeClass: 'bg-[#eff4ff] border border-[#c7d7fe] text-[#1d4ed8]',
  },
  bajo: {
    label: 'Riesgo bajo',
    badgeClass: 'bg-[#ecfdf3] border border-[#abefc6] text-[#067647]',
  },
};

export function DocumentReviewCard({ review, onDraftRecourse }: DocumentReviewCardProps) {
  const [riskFilter, setRiskFilter] = useState<'todos' | RiskLevel>('todos');
  const counts = countFindingsByRisk(review.findings);
  const filtered = filterFindingsByRisk(review.findings, riskFilter);

  const filterButtons: Array<{ id: 'todos' | RiskLevel; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: counts.todos },
    { id: 'alto', label: 'Alto', count: counts.alto },
    { id: 'medio', label: 'Medio', count: counts.medio },
    { id: 'bajo', label: 'Bajo', count: counts.bajo },
  ];

  return (
    <section
      aria-label="Revisión de documento"
      className="mt-5 overflow-hidden rounded-md border border-[#e4e7ec] bg-white"
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e4e7ec] bg-[#f6f7f8] px-5 py-3.5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#1b3a5c]">
            REVISIÓN DE DOCUMENTO
          </p>
          <h4 className="mt-0.5 font-serif text-[18px] font-normal text-[#141921]">
            {review.documentTitle}
          </h4>
        </div>
        <span className="text-[12px] text-[#525d6d]">{review.documentType}</span>
      </div>

      <div className="space-y-6 p-5">
        {/* Resultado y conclusión */}
        <div>
          <h5 className="text-[12px] font-semibold text-[#141921]">Resultado y conclusión</h5>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#344054]">{review.conclusion}</p>
        </div>

        {/* Recurso sugerido */}
        <div className="flex flex-col justify-between gap-4 rounded-md border border-[#e4e7ec] bg-[#f6f7f8] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[#1b3a5c]">Recurso sugerido</p>
            <p className="mt-0.5 font-serif text-[16px] text-[#141921]">
              {review.suggestedRecourse.title}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[#525d6d]">
              {review.suggestedRecourse.summary}
            </p>
            <p className="mt-1.5 text-[12px] text-[#667085]">
              {review.suggestedRecourse.deadlineNote}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onDraftRecourse(
                review.suggestedRecourse.templateId,
                review.suggestedRecourse.title,
                `Basado en la revisión de "${review.documentTitle}": ${review.conclusion}. Hallazgos principales: ${review.findings
                  .map((f) => `[${f.risk.toUpperCase()}] ${f.title}: ${f.recommendation}`)
                  .join(' | ')}`
              )
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#1b3a5c] px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#152e4a]"
          >
            <FileEdit className="h-4 w-4" />
            Redactar escrito
          </button>
        </div>

        {/* Hallazgos con filtro */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h5 className="text-[12px] font-semibold text-[#141921]">
              Hallazgos <span className="font-normal text-[#667085] tabular-nums">({counts.todos})</span>
            </h5>
            <div
              role="group"
              aria-label="Filtrar hallazgos por riesgo"
              className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[#e4e7ec] bg-[#f6f7f8] p-0.5"
            >
              {filterButtons.map((btn) => {
                const active = riskFilter === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setRiskFilter(btn.id)}
                    className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-white text-[#141921] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                        : 'text-[#525d6d] hover:text-[#141921]'
                    }`}
                  >
                    {btn.label} ({btn.count})
                  </button>
                );
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-md border border-[#e4e7ec] px-4 py-5 text-center text-[13px] text-[#525d6d]">
              No hay hallazgos clasificados en este nivel de riesgo.
            </p>
          ) : (
            <ol className="divide-y divide-[#e4e7ec] rounded-md border border-[#e4e7ec]">
              {filtered.map((finding, idx) => {
                const meta = RISK_META[finding.risk];
                return (
                  <li key={finding.id || idx} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h6 className="min-w-0 flex-1 text-[14px] font-semibold text-[#141921]">
                        {idx + 1}. {finding.title}
                      </h6>
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {finding.excerpt && (
                      <blockquote className="mt-2 rounded bg-[#f6f7f8] px-3 py-2 font-serif text-[13px] italic text-[#344054]">
                        {finding.excerpt}
                      </blockquote>
                    )}

                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#344054]">
                      {finding.explanation}
                    </p>

                    <div className="mt-3 space-y-1.5 text-[12.5px]">
                      <p className="text-[#525d6d]">
                        <span className="font-semibold text-[#141921]">Fundamento: </span>
                        {finding.legalBasis}
                      </p>
                      <p className="text-[#525d6d]">
                        <span className="font-semibold text-[#141921]">Recomendación: </span>
                        {finding.recommendation}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <p className="border-t border-[#e4e7ec] pt-3 text-[12px] text-[#667085]">
          Nota de ejercicio profesional: todos los hallazgos son potenciales y referenciales.
          Deben ser verificados frente al expediente físico y la Gaceta Oficial vigente por un
          abogado colegiado.
        </p>
      </div>
    </section>
  );
}
