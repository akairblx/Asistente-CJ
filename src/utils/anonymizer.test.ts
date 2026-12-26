import test from 'node:test';
import assert from 'node:assert/strict';
import { anonymizeSensitiveData } from './anonymizer';
import {
  countFindingsByRisk,
  filterFindingsByRisk,
  isValidBackupPayload,
  selectRelevantLegislation,
} from './validation';
import { INITIAL_LEGISLATION } from '../data/legislation';
import { createDemoConversations } from '../data/demoData';

test('anonymizeSensitiveData hides Venezuelan C.I., RIF, phones and emails', () => {
  const sample =
    'Comparece Juan Pérez, C.I. V-14.567.890, representante de Inversiones Ávila RIF J-40123456-7, tel. +58 414-5551234 y correo juan.perez@ejemplo.ve.';
  const result = anonymizeSensitiveData(sample);

  assert.equal(result.text.includes('14.567.890'), false);
  assert.equal(result.text.includes('J-40123456-7'), false);
  assert.equal(result.text.includes('5551234'), false);
  assert.equal(result.text.includes('juan.perez@ejemplo.ve'), false);
  assert.ok(result.replacementsCount >= 4);
  assert.equal(result.summary.emails, 1);
  assert.equal(result.summary.rifs, 1);
  assert.equal(result.summary.phones, 1);
  assert.equal(result.summary.cedulas, 1);
});

test('demo conversations match mandatory prompt requirements', () => {
  const demos = createDemoConversations();
  assert.equal(demos.length, 2);

  const reviewMsg = demos[0].messages.find((m) => m.review);
  assert.ok(reviewMsg?.review);
  assert.equal(reviewMsg.review.findings.length, 5);

  const counts = countFindingsByRisk(reviewMsg.review.findings);
  assert.equal(counts.todos, 5);
  assert.equal(counts.alto, 2);
  assert.equal(counts.medio, 2);
  assert.equal(counts.bajo, 1);
  assert.equal(filterFindingsByRisk(reviewMsg.review.findings, 'alto').length, 2);

  const draftMsg = demos[1].messages.find((m) => m.generatedDocument);
  assert.ok(draftMsg?.generatedDocument);
  assert.equal(draftMsg.generatedDocument.versions.length, 1);
  assert.equal(draftMsg.generatedDocument.versions[0].label, 'Versión 1');
});

test('selectRelevantLegislation prioritizes matching Venezuelan statutes', () => {
  const results = selectRelevantLegislation(
    'consulta sobre hidrocarburos y reglamento 2026',
    INITIAL_LEGISLATION,
    3
  );
  assert.ok(results.length > 0);
  assert.equal(results[0].id, 'leg_hidrocarburos_2026');
});

test('isValidBackupPayload validates structure strictly', () => {
  assert.equal(isValidBackupPayload(null), false);
  assert.equal(isValidBackupPayload({ app: 'Otro', version: 1 }), false);
  assert.equal(
    isValidBackupPayload({
      app: 'AsistenteCJ',
      version: 1,
      exportedAt: '2026-12-26T00:00:00.000Z',
      profile: { id: 'u1', fullName: 'Test', email: 'test@cj.ve', primaryArea: 'Civil', createdAt: '' },
      workspace: {
        conversations: [],
        customLegislation: [],
        disabledLegislationIds: [],
        preferences: {
          model: 'gemini-helium',
          anonymizeByDefault: true,
          strictWarningFooter: true,
          autoIncludeLegislation: true,
        },
      },
    }),
    true
  );
});
