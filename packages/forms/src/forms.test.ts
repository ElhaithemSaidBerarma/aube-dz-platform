import { describe, expect, it } from 'vitest';
import { SEED_FORM_DEFINITIONS, newCategoryDefinition } from './seed-definitions';
import { checkDefinition } from './definition-rules';
import { validateAnswers } from './validate';
import type { FormDefinition } from './types';

const refs = { countries: new Set(['DZ', 'FR']), wilayas: new Set(['16', '31']), sectors: new Set(['TECH', 'SERVICES']), services: new Set(['DOMICILIATION', 'COMPANY_CREATION']) };
const clone = (d: FormDefinition) => structuredClone(d);
const today = '2026-12-09';

const expert = {
  applicant_type: 'PERSON',
  full_name: 'Exemple Fictif',
  email: 'x@example.test',
  phone: '+33612345678',
  whatsapp_same_as_phone: true,
  country_of_residence: 'FR',
  city: 'Lyon',
  preferred_language: 'FR',
  preferred_channel: 'EMAIL',
  specializations: ['FINANCE'],
  sectors: ['TECH'],
  years_experience: 10,
  qualifications: 'Master',
  experience_summary: 'x'.repeat(60),
  languages: ['FR'],
  engagement_type: ['CONSULTING'],
  availability: 'PART_TIME',
  remote_possible: true,
  privacy_ack: true,
  accuracy_declaration: true,
};

describe('seed definitions', () => {
  for (const [code, def] of Object.entries(SEED_FORM_DEFINITIONS))
    it(`${code} passes definition rules`, () => expect(checkDefinition(def, {})).toEqual([]));
  it('new category definition contains the locked common block', () => expect(checkDefinition(newCategoryDefinition('PARTNER', 'شريك', 'Partenaire'), {})).toEqual([]));
});

describe('locked fields (BR-15, FB-02)', () => {
  const prev = SEED_FORM_DEFINITIONS.EXPERT;
  it('removing a core field is refused', () => {
    const d = clone(prev);
    d.fields = d.fields.filter((f) => f.key !== 'email');
    expect(checkDefinition(d, { previous: prev }).some((i) => i.code === 'FORM_LOCKED_FIELD_CHANGED' && i.key === 'email')).toBe(true);
  });
  it('retyping a field is refused', () => {
    const d = clone(prev);
    d.fields.find((f) => f.key === 'years_experience')!.type = 'short_text';
    expect(checkDefinition(d, { previous: prev }).some((i) => i.code === 'FIELD_TYPE_CHANGED')).toBe(true);
  });
  it('making a locked field optional is refused', () => {
    const d = clone(prev);
    d.fields.find((f) => f.key === 'specializations')!.required = false;
    expect(checkDefinition(d, { previous: prev }).some((i) => i.code === 'FORM_LOCKED_FIELD_CHANGED')).toBe(true);
  });
  it('removing an option code of a reporting field is refused; adding one is allowed', () => {
    const d = clone(prev);
    const f = d.fields.find((x) => x.key === 'specializations')!;
    f.options = f.options!.filter((o) => o.code !== 'LEGAL');
    expect(checkDefinition(d, { previous: prev }).some((i) => i.code === 'OPTION_CODE_CHANGED')).toBe(true);
    const d2 = clone(prev);
    d2.fields.find((x) => x.key === 'specializations')!.options!.push({ code: 'TOURISM', label: { ar: 'السياحة', fr: 'Tourisme' } });
    expect(checkDefinition(d2, { previous: prev })).toEqual([]);
  });
  it('a custom field with answers can only be retired', () => {
    const d = clone(prev);
    d.fields = d.fields.filter((f) => f.key !== 'linkedin_url');
    expect(checkDefinition(d, { previous: prev, fieldsWithAnswers: new Set(['linkedin_url']) }).length).toBe(1);
    const d2 = clone(prev);
    d2.fields.find((f) => f.key === 'linkedin_url')!.retired = true;
    expect(checkDefinition(d2, { previous: prev, fieldsWithAnswers: new Set(['linkedin_url']) })).toEqual([]);
  });
  it('labels may change freely', () => {
    const d = clone(prev);
    d.fields.find((f) => f.key === 'email')!.label = { ar: 'بريدك', fr: 'Votre e-mail' };
    expect(checkDefinition(d, { previous: prev })).toEqual([]);
  });
  it('missing translation is reported', () => {
    const d = clone(prev);
    d.fields.find((f) => f.key === 'qualifications')!.label.ar = '';
    expect(checkDefinition(d, {}).some((i) => i.code === 'MISSING_TRANSLATION')).toBe(true);
  });
});

describe('answer validation (same code in browser and server)', () => {
  const def = SEED_FORM_DEFINITIONS.EXPERT;
  it('valid expert living in France without wilaya', () => expect(validateAnswers(def, expert, refs, {}, { today }).ok).toBe(true));
  it('wilaya required when country is DZ', () => {
    const r = validateAnswers(def, { ...expert, country_of_residence: 'DZ' }, refs, {}, { today });
    expect(r.ok === false && r.errors.some((e) => e.key === 'wilaya_id')).toBe(true);
  });
  it('invalid phone and email rejected', () => {
    const r = validateAnswers(def, { ...expert, phone: '+33123', email: 'nope' }, refs, {}, { today });
    expect(r.ok === false && r.errors.map((e) => e.key).sort()).toEqual(['email', 'phone']);
  });
  it('consents must be true', () => {
    const r = validateAnswers(def, { ...expert, privacy_ack: false }, refs, {}, { today });
    expect(r.ok).toBe(false);
  });
  it('unknown fields rejected', () => {
    const r = validateAnswers(def, { ...expert, national_id: '123' }, refs, {}, { today });
    expect(r.ok === false && r.errors[0].message).toBe('unknown_field');
  });
  it('hidden conditional fields are dropped from the cleaned data', () => {
    const r = validateAnswers(def, { ...expert, whatsapp_phone: '+33699999999' }, refs, {}, { today });
    expect(r.ok && r.data.whatsapp_phone).toBeUndefined();
  });
  it('flagged option (FINANCING_ORIENTATION) refused while the investor flag is off', () => {
    const ph = SEED_FORM_DEFINITIONS.PROJECT_HOLDER;
    const a = {
      ...expert,
      project_name: 'Projet',
      project_sector_id: 'TECH',
      project_location_country: 'FR',
      project_stage: 'IDEA',
      project_description: 'x'.repeat(60),
      target_market: 'clients locaux',
      product_or_service: 'service local',
      team_size: 2,
      estimated_budget_range: 'LT_1M',
      self_funding_range: 'NONE',
      support_needed: ['FINANCING_ORIENTATION'],
      has_business_plan: false,
    };
    for (const k of ['specializations', 'sectors', 'years_experience', 'qualifications', 'experience_summary', 'languages', 'engagement_type', 'availability', 'remote_possible']) delete (a as Record<string, unknown>)[k];
    const off = validateAnswers(ph, a, refs, { FEATURE_INVESTOR_FORM: false }, { today });
    expect(off.ok === false && off.errors.some((e) => e.key === 'support_needed')).toBe(true);
    expect(validateAnswers(ph, a, refs, { FEATURE_INVESTOR_FORM: true }, { today }).ok).toBe(true);
  });
});
