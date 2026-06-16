import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { CampaignStatus, CampaignType } from './enums';
import { CampaignStep } from './campaign-step.entity';

@Entity('campaigns')
export class Campaign extends BaseEntity {
  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'enum', enum: CampaignType, enumName: 'campaign_type_enum', default: CampaignType.Single })
  type!: CampaignType;

  @Column({ type: 'enum', enum: CampaignStatus, enumName: 'campaign_status_enum', default: CampaignStatus.Draft })
  status!: CampaignStatus;

  /** Segment id whose members are the audience for this campaign. */
  @Column({ name: 'segment_id', type: 'uuid', nullable: true })
  segmentId!: string | null;

  /** Sender pool override; falls back to the Telnyx default profile when null. */
  @Column({ name: 'messaging_profile_id', type: 'varchar', nullable: true })
  messagingProfileId!: string | null;

  /**
   * Time-zone aware sending window, e.g.
   * { timezone: 'America/New_York', daysOfWeek: [1,2,3,4,5], start: '09:00', end: '18:00' }
   */
  @Column({ name: 'sending_window', type: 'jsonb', nullable: true })
  sendingWindow!: Record<string, unknown> | null;

  /** When to begin sending. Null = send immediately on launch. */
  @Column({ name: 'scheduled_at', type: 'timestamptz', nullable: true })
  scheduledAt!: Date | null;

  /**
   * A/B variants: [{ key: 'A', templateId, weight: 50 }, ...]. Empty = single body.
   */
  @Column({ name: 'ab_variants', type: 'jsonb', default: [] })
  abVariants!: Array<Record<string, unknown>>;

  @OneToMany(() => CampaignStep, (s) => s.campaign, { cascade: true })
  steps!: CampaignStep[];
}
