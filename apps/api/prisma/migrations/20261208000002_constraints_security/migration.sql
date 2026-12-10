-- Constraints, append-only protections, grants and privacy_redact (technical/02 §2.2–2.3).
-- Runs as the migration role (aube_migrator, table owner).

-- ------------------------------------------------------------ CHECK constraints
ALTER TABLE users ADD CONSTRAINT users_type_chk CHECK (user_type IN ('STAFF','EXTERNAL'));
ALTER TABLE users ADD CONSTRAINT users_status_chk CHECK (status IN ('ACTIVE','DISABLED'));

ALTER TABLE people ADD CONSTRAINT people_lang_chk CHECK (preferred_language IS NULL OR preferred_language IN ('AR','FR'));
ALTER TABLE people ADD CONSTRAINT people_channel_chk CHECK (preferred_channel IS NULL OR preferred_channel IN ('PHONE','WHATSAPP','EMAIL'));
ALTER TABLE people ADD CONSTRAINT people_wilaya_chk CHECK (country_code <> 'DZ' OR wilaya_id IS NOT NULL);

ALTER TABLE person_not_duplicate_pairs ADD CONSTRAINT pnd_order_chk CHECK (person_a_id < person_b_id);
ALTER TABLE person_merges ADD CONSTRAINT pm_distinct_chk CHECK (source_person_id <> target_person_id);

ALTER TABLE submissions ADD CONSTRAINT submissions_status_chk
  CHECK (status IN ('NEW','UNDER_REVIEW','CONTACTED','ACCEPTED','REJECTED','COMPLETED','WITHDRAWN'));
ALTER TABLE submissions ADD CONSTRAINT submissions_applicant_type_chk CHECK (applicant_type IN ('PERSON','ORGANIZATION'));
ALTER TABLE submissions ADD CONSTRAINT submissions_reference_chk CHECK (reference ~ '^AUBE-[0-9]{4}-[0-9A-HJKMNP-TV-Z]{6}$');
ALTER TABLE submissions ADD CONSTRAINT submissions_language_chk CHECK (language IN ('AR','FR'));
ALTER TABLE submissions ADD CONSTRAINT submissions_source_chk CHECK (source IN ('WEB','ADMIN_ENTRY','IMPORT'));
ALTER TABLE submissions ADD CONSTRAINT submissions_closed_chk
  CHECK ((status IN ('REJECTED','COMPLETED','WITHDRAWN')) = (closed_at IS NOT NULL));

ALTER TABLE service_request_details ADD CONSTRAINT srd_company_chk CHECK (company_status IN ('NOT_CREATED','IN_CREATION','EXISTING'));
ALTER TABLE service_request_details ADD CONSTRAINT srd_timeline_chk CHECK (desired_timeline IN ('ASAP','ONE_MONTH','THREE_MONTHS','NOT_SURE'));
ALTER TABLE project_holder_details ADD CONSTRAINT phd_stage_chk CHECK (project_stage IN ('IDEA','PROTOTYPE','LAUNCH','OPERATING','EXPANSION'));
ALTER TABLE project_holder_details ADD CONSTRAINT phd_budget_chk CHECK (estimated_budget_range IN ('LT_1M','1M_5M','5M_20M','20M_100M','GT_100M','UNKNOWN'));
ALTER TABLE project_holder_details ADD CONSTRAINT phd_self_chk CHECK (self_funding_range IN ('NONE','LT_1M','1M_5M','5M_20M','20M_100M','GT_100M','UNKNOWN'));
ALTER TABLE expert_details ADD CONSTRAINT ed_years_chk CHECK (years_experience BETWEEN 0 AND 60);
ALTER TABLE investor_details ADD CONSTRAINT id_profile_chk CHECK (investor_profile IN ('INDIVIDUAL','COMPANY','DIASPORA_INDIVIDUAL','OTHER'));
ALTER TABLE investor_details ADD CONSTRAINT id_capacity_chk CHECK (capacity_range IN ('LT_5M','5M_20M','20M_100M','GT_100M','PREFER_NOT_SAY'));
ALTER TABLE investor_details ADD CONSTRAINT id_involvement_chk CHECK (involvement IN ('PASSIVE','ADVISORY','ACTIVE'));

ALTER TABLE idempotency_records ADD CONSTRAINT idem_status_chk CHECK (status IN ('IN_PROGRESS','COMPLETED'));

ALTER TABLE submission_status_history ADD CONSTRAINT ssh_status_chk
  CHECK (to_status IN ('NEW','UNDER_REVIEW','CONTACTED','ACCEPTED','REJECTED','COMPLETED','WITHDRAWN'));
ALTER TABLE submission_status_history ADD CONSTRAINT ssh_interview_chk CHECK (NOT interview_confirmed OR interview_held_on IS NOT NULL);
ALTER TABLE submission_status_history ADD CONSTRAINT ssh_reason_code_chk CHECK (reason_code IS NULL OR reason_code IN
  ('SPAM','DUPLICATE','OUT_OF_SCOPE','NO_ANSWER','APPLICANT_DECLINED','NOT_ELIGIBLE','APPLICANT_REQUEST','REOPEN','OTHER'));

ALTER TABLE notes ADD CONSTRAINT notes_kind_chk CHECK (kind IN ('NOTE','CONTACT'));
ALTER TABLE note_versions ADD CONSTRAINT nv_body_chk CHECK (char_length(body) BETWEEN 1 AND 5000);
ALTER TABLE note_versions ADD CONSTRAINT nv_channel_chk CHECK (contact_channel IS NULL OR contact_channel IN ('PHONE','WHATSAPP','EMAIL','MEETING','VIDEO','OTHER'));
ALTER TABLE note_versions ADD CONSTRAINT nv_direction_chk CHECK (contact_direction IS NULL OR contact_direction IN ('OUTGOING','INCOMING'));

ALTER TABLE document_versions ADD CONSTRAINT dv_source_chk CHECK (source IN ('APPLICANT_UPLOAD','ADMIN_EMAIL','ADMIN_WHATSAPP','ADMIN_IN_PERSON','ADMIN_OTHER'));
ALTER TABLE document_versions ADD CONSTRAINT dv_scan_chk CHECK (scan_status IN ('PENDING_SCAN','CLEAN','INFECTED','SCAN_ERROR'));
ALTER TABLE document_access_log ADD CONSTRAINT dal_action_chk CHECK (action IN ('VIEW','DOWNLOAD'));

ALTER TABLE audit_events ADD CONSTRAINT ae_actor_chk CHECK (actor_type IN ('USER','PUBLIC','SYSTEM'));
ALTER TABLE anonymization_log ADD CONSTRAINT al_scope_chk CHECK (scope IN ('SUBMISSION','PERSON'));
ALTER TABLE email_outbox ADD CONSTRAINT eo_template_chk CHECK (template IN ('SUBMISSION_RECEIVED','ADMIN_NEW_SUBMISSION'));
ALTER TABLE email_outbox ADD CONSTRAINT eo_status_chk CHECK (status IN ('PENDING','SENT','FAILED'));

ALTER TABLE categories ADD CONSTRAINT cat_kind_chk CHECK (kind IN ('BUILTIN','CUSTOM'));
ALTER TABLE categories ADD CONSTRAINT cat_code_chk CHECK (code ~ '^[A-Z][A-Z_]{2,39}$');
ALTER TABLE categories ADD CONSTRAINT cat_interview_chk CHECK (code NOT IN ('EXPERT','INVESTOR') OR interview_required);
ALTER TABLE forms ADD CONSTRAINT forms_status_chk CHECK (status IN ('DRAFT','PUBLISHED','DISABLED','ARCHIVED'));

ALTER TABLE pages ADD CONSTRAINT pages_kind_chk CHECK (page_kind IN ('SYSTEM','CUSTOM'));
ALTER TABLE pages ADD CONSTRAINT pages_lang_chk CHECK (languages IN ('AR_FR','AR_ONLY','FR_ONLY'));
ALTER TABLE pages ADD CONSTRAINT pages_status_chk CHECK (status IN ('DRAFT','PUBLISHED','UNPUBLISHED'));
ALTER TABLE pages ADD CONSTRAINT pages_slug_chk CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE page_drafts ADD CONSTRAINT pd_lang_chk CHECK (language IN ('AR','FR'));
ALTER TABLE page_versions ADD CONSTRAINT pv_render_chk CHECK (render_status IN ('PENDING','RENDERED','FAILED'));
ALTER TABLE site_releases ADD CONSTRAINT sr_status_chk CHECK (status IN ('BUILDING','READY','ACTIVE','FAILED','SUPERSEDED'));
CREATE UNIQUE INDEX site_releases_one_active ON site_releases ((status)) WHERE status = 'ACTIVE';

-- ------------------------------------------------------------ Search indexes
CREATE INDEX submissions_search_trgm ON submissions USING gin (search_text gin_trgm_ops);
CREATE INDEX submissions_reference_trgm ON submissions USING gin (reference gin_trgm_ops);
CREATE INDEX submissions_follow_up ON submissions (follow_up_at) WHERE follow_up_at IS NOT NULL;

-- ------------------------------------------------------------ Constraint triggers
-- Contact metadata is present iff the note is a CONTACT note.
CREATE OR REPLACE FUNCTION note_version_kind_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE k text;
BEGIN
  SELECT kind INTO k FROM notes WHERE id = NEW.note_id;
  IF k = 'CONTACT' AND (NEW.contact_channel IS NULL OR NEW.contact_direction IS NULL OR NEW.occurred_at IS NULL) THEN
    RAISE EXCEPTION 'contact note requires channel, direction and occurred_at';
  END IF;
  IF k = 'NOTE' AND (NEW.contact_channel IS NOT NULL OR NEW.contact_direction IS NOT NULL OR NEW.occurred_at IS NOT NULL) THEN
    RAISE EXCEPTION 'internal note must not carry contact metadata';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER note_versions_kind BEFORE INSERT ON note_versions FOR EACH ROW EXECUTE FUNCTION note_version_kind_check();

-- Audit log is append-only for everybody (owner included).
CREATE OR REPLACE FUNCTION audit_events_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END $$;
CREATE TRIGGER audit_events_no_update BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION audit_events_immutable();
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events FOR EACH STATEMENT EXECUTE FUNCTION audit_events_immutable();

-- ------------------------------------------------------------ Grants (runtime role aube_app)
REVOKE ALL ON "_prisma_migrations" FROM aube_app;

REVOKE UPDATE, DELETE ON audit_events, submission_status_history, note_versions, submission_custom_answers,
  form_versions, document_access_log, anonymization_log, site_settings_versions, privacy_notice_versions FROM aube_app;
GRANT UPDATE (superseded_at) ON form_versions TO aube_app;
GRANT UPDATE (ledger_written_at) ON anonymization_log TO aube_app;

REVOKE UPDATE, DELETE ON document_versions FROM aube_app;
GRANT UPDATE (scan_status, scan_attempts, scan_last_error, scan_threat, scanned_at, object_deleted_at) ON document_versions TO aube_app;

REVOKE UPDATE, DELETE ON page_versions FROM aube_app;
GRANT UPDATE (render_status, render_error, activated_at) ON page_versions TO aube_app;

-- Submissions and their records are never deleted (BR-06).
REVOKE DELETE ON submissions, people, organizations, notes, documents, submission_documents,
  service_request_details, project_holder_details, expert_details, trainer_details, investor_details,
  submission_services, submission_sectors, submission_multi_choices, person_merges, person_merge_moves,
  users, email_outbox, exports FROM aube_app;
-- organization_members rows are only removed by privacy_redact.
REVOKE DELETE ON organization_members FROM aube_app;

-- ------------------------------------------------------------ privacy_redact (D-49, D-60)
-- The only code path allowed to overwrite personal fields of immutable tables.
-- Idempotent: running it twice (or replaying after a restore) changes nothing more.

CREATE OR REPLACE FUNCTION privacy_redact_submission_data(p_submission uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE submissions SET search_text = NULL, submitted_ip_hash = NULL, anonymized_at = COALESCE(anonymized_at, now())
   WHERE id = p_submission;
  UPDATE project_holder_details SET project_name = NULL WHERE submission_id = p_submission;
  UPDATE trainer_details SET training_topics = NULL WHERE submission_id = p_submission;
  -- custom answers: keep choice codes / numbers / booleans, drop free text
  UPDATE submission_custom_answers a SET answers = COALESCE((
      SELECT jsonb_object_agg(e.key, e.value)
        FROM jsonb_each(a.answers) e
       WHERE EXISTS (
         SELECT 1 FROM form_versions fv, jsonb_array_elements(fv.definition -> 'fields') f
          WHERE fv.id = a.form_version_id AND f ->> 'key' = e.key
            AND f ->> 'type' IN ('single_choice','multi_choice','yes_no','wilaya','country','sector','sector_multi','service_multi','number'))
    ), '{}'::jsonb)
   WHERE a.submission_id = p_submission;
  UPDATE note_versions nv SET body = '[anonymized]'
    FROM notes n WHERE n.id = nv.note_id AND n.submission_id = p_submission AND nv.body <> '[anonymized]';
  UPDATE document_versions dv SET original_filename = 'document-' || dv.id::text
    FROM submission_documents sd, documents d
   WHERE sd.submission_id = p_submission AND d.id = sd.document_id AND dv.document_id = d.id
     AND dv.original_filename <> 'document-' || dv.id::text;
  UPDATE email_outbox SET to_address = NULL WHERE submission_id = p_submission AND to_address IS NOT NULL;
  DELETE FROM upload_tokens WHERE consumed_by_submission_id = p_submission;
END $$;

CREATE OR REPLACE FUNCTION privacy_redact(p_scope text, p_target uuid, p_request uuid, p_reason text, p_actor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  s record;
  v_person uuid;
  v_org uuid;
  v_placeholder uuid;
  v_others int;
BEGIN
  IF p_scope = 'SUBMISSION' THEN
    SELECT * INTO s FROM submissions WHERE id = p_target FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'submission % not found', p_target; END IF;
    PERFORM privacy_redact_submission_data(p_target);

    -- shared person rule
    v_person := s.person_id;
    SELECT count(*) INTO v_others FROM submissions
     WHERE person_id = v_person AND id <> p_target AND anonymized_at IS NULL;
    IF v_others > 0 THEN
      INSERT INTO people (full_name, country_code, wilaya_id, is_placeholder, anonymized_at)
        SELECT 'ANONYMIZED', country_code, wilaya_id, true, now() FROM people WHERE id = v_person
        RETURNING id INTO v_placeholder;
      UPDATE submissions SET person_id = v_placeholder WHERE id = p_target;
    ELSE
      UPDATE people SET full_name = 'ANONYMIZED', email_normalized = NULL, phone_e164 = NULL, whatsapp_e164 = NULL,
             city = NULL, anonymized_at = COALESCE(anonymized_at, now())
       WHERE id = v_person;
    END IF;

    -- shared organization rule (D-60)
    v_org := s.organization_id;
    IF v_org IS NOT NULL THEN
      SELECT count(*) INTO v_others FROM submissions
       WHERE organization_id = v_org AND id <> p_target AND anonymized_at IS NULL;
      IF v_others > 0 THEN
        INSERT INTO organizations (legal_name, legal_name_normalized, country_code, wilaya_id, is_placeholder, anonymized_at)
          SELECT 'ANONYMIZED', 'anonymized', country_code, wilaya_id, true, now() FROM organizations WHERE id = v_org
          RETURNING id INTO v_placeholder;
        UPDATE submissions SET organization_id = v_placeholder WHERE id = p_target;
        DELETE FROM organization_members WHERE organization_id = v_org AND person_id = v_person;
      ELSE
        UPDATE organizations SET legal_name = 'ANONYMIZED', legal_name_normalized = 'anonymized',
               anonymized_at = COALESCE(anonymized_at, now()) WHERE id = v_org;
        DELETE FROM organization_members WHERE organization_id = v_org;
      END IF;
    END IF;

  ELSIF p_scope = 'PERSON' THEN
    FOR s IN SELECT * FROM submissions
              WHERE person_id = p_target
                 OR person_id IN (SELECT id FROM people WHERE merged_into_person_id = p_target)
    LOOP
      PERFORM privacy_redact_submission_data(s.id);
      IF s.organization_id IS NOT NULL THEN
        SELECT count(*) INTO v_others FROM submissions
         WHERE organization_id = s.organization_id AND anonymized_at IS NULL;
        IF v_others = 0 THEN
          UPDATE organizations SET legal_name = 'ANONYMIZED', legal_name_normalized = 'anonymized',
                 anonymized_at = COALESCE(anonymized_at, now()) WHERE id = s.organization_id;
        END IF;
      END IF;
    END LOOP;
    DELETE FROM organization_members
     WHERE person_id = p_target OR person_id IN (SELECT id FROM people WHERE merged_into_person_id = p_target);
    UPDATE people SET full_name = 'ANONYMIZED', email_normalized = NULL, phone_e164 = NULL, whatsapp_e164 = NULL,
           city = NULL, anonymized_at = COALESCE(anonymized_at, now())
     WHERE id = p_target OR merged_into_person_id = p_target;
  ELSE
    RAISE EXCEPTION 'unknown scope %', p_scope;
  END IF;

  INSERT INTO anonymization_log (request_id, scope, target_id, reason_code, performed_by_user_id)
  VALUES (p_request, p_scope, p_target, p_reason, p_actor)
  ON CONFLICT (request_id) DO NOTHING;
END $$;

REVOKE ALL ON FUNCTION privacy_redact(text, uuid, uuid, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION privacy_redact_submission_data(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION privacy_redact(text, uuid, uuid, text, uuid) TO aube_app;
