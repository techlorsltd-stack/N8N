import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';
import { AutomationTrigger } from './enums';

/**
 * A single IF/THEN automation. `conditions` and `actions` are JSON documents
 * interpreted by the RulesEngine, e.g.
 *   trigger: message.received
 *   conditions: [{ field: 'keyword', op: 'equals', value: 'STOP' }]
 *   actions: [{ type: 'opt_out' }, { type: 'reply', body: 'You are unsubscribed.' }]
 */
@Entity('automation_rules')
export class AutomationRule extends BaseEntity {
  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'boolean', default: true })
  enabled!: boolean;

  @Column({ type: 'int', default: 100 })
  priority!: number; // lower runs first

  @Index()
  @Column({ type: 'enum', enum: AutomationTrigger, enumName: 'automation_trigger_enum' })
  trigger!: AutomationTrigger;

  /** Optional scope: only fire for this campaign when set. */
  @Column({ name: 'campaign_id', type: 'uuid', nullable: true })
  campaignId!: string | null;

  @Column({ type: 'jsonb', default: [] })
  conditions!: Array<Record<string, unknown>>;

  @Column({ type: 'jsonb', default: [] })
  actions!: Array<Record<string, unknown>>;
}
