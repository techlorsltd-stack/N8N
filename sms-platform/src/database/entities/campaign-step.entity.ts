import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Campaign } from './campaign.entity';

/**
 * One step in a drip/sequence campaign. `delayMinutes` is measured from the
 * previous step (or campaign start for step 0).
 */
@Entity('campaign_steps')
export class CampaignStep extends BaseEntity {
  @Index()
  @Column({ name: 'campaign_id', type: 'uuid' })
  campaignId!: string;

  @ManyToOne(() => Campaign, (c) => c.steps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'campaign_id' })
  campaign!: Campaign;

  @Column({ name: 'step_order', type: 'int' })
  stepOrder!: number;

  @Column({ name: 'delay_minutes', type: 'int', default: 0 })
  delayMinutes!: number;

  /** Inline body, or null when templateId is set. */
  @Column({ type: 'text', nullable: true })
  body!: string | null;

  @Column({ name: 'template_id', type: 'uuid', nullable: true })
  templateId!: string | null;
}
