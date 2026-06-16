import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema for the SMS platform: contacts, segments/tags, templates,
 * campaigns + steps, messages, conversations + notes, suppression list,
 * sender numbers, automation rules, agents and audit logs.
 */
export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // --- Enum types ---
    await queryRunner.query(`CREATE TYPE "consent_status_enum" AS ENUM ('unknown','opted_in','opted_out')`);
    await queryRunner.query(`CREATE TYPE "message_direction_enum" AS ENUM ('outbound','inbound')`);
    await queryRunner.query(`CREATE TYPE "message_status_enum" AS ENUM ('queued','sent','delivered','failed','received')`);
    await queryRunner.query(`CREATE TYPE "failure_class_enum" AS ENUM ('none','invalid_number','carrier_block','rate_limit','opted_out','unknown')`);
    await queryRunner.query(`CREATE TYPE "campaign_type_enum" AS ENUM ('single','drip','sequence')`);
    await queryRunner.query(`CREATE TYPE "campaign_status_enum" AS ENUM ('draft','scheduled','running','paused','completed')`);
    await queryRunner.query(`CREATE TYPE "conversation_status_enum" AS ENUM ('open','pending','resolved')`);
    await queryRunner.query(`CREATE TYPE "automation_trigger_enum" AS ENUM ('message.received','message.delivered','message.failed','time.delay')`);

    // --- contacts ---
    await queryRunner.query(`
      CREATE TABLE "contacts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "phone" varchar(20) NOT NULL,
        "country" varchar(2),
        "first_name" varchar,
        "last_name" varchar,
        "company" varchar,
        "consent_status" "consent_status_enum" NOT NULL DEFAULT 'unknown',
        "opted_out_at" timestamptz,
        "custom_fields" jsonb NOT NULL DEFAULT '{}'
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_contacts_phone" ON "contacts" ("phone")`);

    // --- tags + contact_tags ---
    await queryRunner.query(`
      CREATE TABLE "tags" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar NOT NULL,
        "color" varchar(16)
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_tags_name" ON "tags" ("name")`);
    await queryRunner.query(`
      CREATE TABLE "contact_tags" (
        "contactsId" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE CASCADE,
        "tagsId" uuid NOT NULL REFERENCES "tags"("id") ON DELETE CASCADE,
        PRIMARY KEY ("contactsId","tagsId")
      )`);

    // --- segments ---
    await queryRunner.query(`
      CREATE TABLE "segments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar NOT NULL,
        "description" text,
        "filter" jsonb NOT NULL DEFAULT '{}'
      )`);

    // --- message_templates ---
    await queryRunner.query(`
      CREATE TABLE "message_templates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar NOT NULL,
        "body" text NOT NULL,
        "variables" jsonb NOT NULL DEFAULT '[]'
      )`);

    // --- campaigns ---
    await queryRunner.query(`
      CREATE TABLE "campaigns" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar NOT NULL,
        "type" "campaign_type_enum" NOT NULL DEFAULT 'single',
        "status" "campaign_status_enum" NOT NULL DEFAULT 'draft',
        "segment_id" uuid,
        "messaging_profile_id" varchar,
        "sending_window" jsonb,
        "scheduled_at" timestamptz,
        "ab_variants" jsonb NOT NULL DEFAULT '[]'
      )`);

    // --- campaign_steps ---
    await queryRunner.query(`
      CREATE TABLE "campaign_steps" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
        "step_order" int NOT NULL,
        "delay_minutes" int NOT NULL DEFAULT 0,
        "body" text,
        "template_id" uuid
      )`);
    await queryRunner.query(`CREATE INDEX "idx_campaign_steps_campaign" ON "campaign_steps" ("campaign_id")`);

    // --- conversations ---
    await queryRunner.query(`
      CREATE TABLE "conversations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "contact_id" uuid NOT NULL,
        "channel_number" varchar(20) NOT NULL,
        "status" "conversation_status_enum" NOT NULL DEFAULT 'open',
        "assigned_agent_id" uuid,
        "assigned_team_id" uuid,
        "labels" jsonb NOT NULL DEFAULT '[]',
        "last_message_at" timestamptz,
        "last_inbound_at" timestamptz,
        "first_response_at" timestamptz
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_conversations_contact" ON "conversations" ("contact_id")`);
    await queryRunner.query(`CREATE INDEX "idx_conversations_agent" ON "conversations" ("assigned_agent_id")`);

    // --- messages ---
    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "direction" "message_direction_enum" NOT NULL,
        "status" "message_status_enum" NOT NULL DEFAULT 'queued',
        "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
        "conversation_id" uuid REFERENCES "conversations"("id") ON DELETE SET NULL,
        "campaign_id" uuid,
        "campaign_step_id" uuid,
        "from_number" varchar(20) NOT NULL,
        "to_number" varchar(20) NOT NULL,
        "body" text NOT NULL,
        "provider_message_id" varchar,
        "failure_class" "failure_class_enum" NOT NULL DEFAULT 'none',
        "failure_detail" text,
        "segment_count" int NOT NULL DEFAULT 1,
        "cost" numeric(12,6),
        "retry_count" int NOT NULL DEFAULT 0,
        "ab_variant" varchar,
        "sent_at" timestamptz,
        "delivered_at" timestamptz
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_messages_provider_id" ON "messages" ("provider_message_id")`);
    await queryRunner.query(`CREATE INDEX "idx_messages_contact" ON "messages" ("contact_id")`);
    await queryRunner.query(`CREATE INDEX "idx_messages_conversation" ON "messages" ("conversation_id")`);
    await queryRunner.query(`CREATE INDEX "idx_messages_campaign" ON "messages" ("campaign_id")`);
    await queryRunner.query(`CREATE INDEX "idx_messages_status_direction" ON "messages" ("status","direction")`);

    // --- conversation_notes ---
    await queryRunner.query(`
      CREATE TABLE "conversation_notes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "conversation_id" uuid NOT NULL,
        "author_id" uuid,
        "body" text NOT NULL
      )`);
    await queryRunner.query(`CREATE INDEX "idx_notes_conversation" ON "conversation_notes" ("conversation_id")`);

    // --- suppressions ---
    await queryRunner.query(`
      CREATE TABLE "suppressions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "phone" varchar(20) NOT NULL,
        "reason" varchar NOT NULL DEFAULT 'stop_keyword',
        "country" varchar(2),
        "source" text
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_suppressions_phone" ON "suppressions" ("phone")`);

    // --- sender_numbers ---
    await queryRunner.query(`
      CREATE TABLE "sender_numbers" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "phone_number" varchar(20) NOT NULL,
        "messaging_profile_id" varchar,
        "country" varchar(2),
        "active" boolean NOT NULL DEFAULT true,
        "rate_limit_per_second" numeric(6,2),
        "last_used_at" timestamptz
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_sender_numbers_phone" ON "sender_numbers" ("phone_number")`);

    // --- automation_rules ---
    await queryRunner.query(`
      CREATE TABLE "automation_rules" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "name" varchar NOT NULL,
        "enabled" boolean NOT NULL DEFAULT true,
        "priority" int NOT NULL DEFAULT 100,
        "trigger" "automation_trigger_enum" NOT NULL,
        "campaign_id" uuid,
        "conditions" jsonb NOT NULL DEFAULT '[]',
        "actions" jsonb NOT NULL DEFAULT '[]'
      )`);
    await queryRunner.query(`CREATE INDEX "idx_rules_trigger" ON "automation_rules" ("trigger")`);

    // --- agents ---
    await queryRunner.query(`
      CREATE TABLE "agents" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "email" varchar NOT NULL,
        "name" varchar NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        "skills" jsonb NOT NULL DEFAULT '[]',
        "team_id" uuid
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_agents_email" ON "agents" ("email")`);

    // --- audit_logs ---
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "action" varchar NOT NULL,
        "entity_type" varchar,
        "entity_id" uuid,
        "actor_id" uuid,
        "payload" jsonb NOT NULL DEFAULT '{}'
      )`);
    await queryRunner.query(`CREATE INDEX "idx_audit_action" ON "audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX "idx_audit_entity" ON "audit_logs" ("entity_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "agents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "automation_rules"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sender_numbers"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "suppressions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_notes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "campaign_steps"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "campaigns"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "message_templates"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "segments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "contact_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "contacts"`);

    await queryRunner.query(`DROP TYPE IF EXISTS "automation_trigger_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "conversation_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "campaign_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "campaign_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "failure_class_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "message_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "message_direction_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "consent_status_enum"`);
  }
}
