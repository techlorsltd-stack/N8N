import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from './base.entity';
import { Contact } from './contact.entity';
import { Conversation } from './conversation.entity';
import { FailureClass, MessageDirection, MessageStatus } from './enums';

/**
 * The single source of truth for every inbound/outbound SMS and its delivery
 * state. Outbound rows progress queued -> sent -> delivered | failed via DLR
 * callbacks; inbound rows are created as `received`.
 */
@Entity('messages')
@Index(['status', 'direction'])
export class Message extends BaseEntity {
  @Column({ type: 'enum', enum: MessageDirection, enumName: 'message_direction_enum' })
  direction!: MessageDirection;

  @Column({ type: 'enum', enum: MessageStatus, enumName: 'message_status_enum', default: MessageStatus.Queued })
  status!: MessageStatus;

  @Index()
  @Column({ name: 'contact_id', type: 'uuid', nullable: true })
  contactId!: string | null;

  @ManyToOne(() => Contact, (c) => c.messages, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'contact_id' })
  contact!: Contact | null;

  @Index()
  @Column({ name: 'conversation_id', type: 'uuid', nullable: true })
  conversationId!: string | null;

  @ManyToOne(() => Conversation, (c) => c.messages, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'conversation_id' })
  conversation!: Conversation | null;

  @Index()
  @Column({ name: 'campaign_id', type: 'uuid', nullable: true })
  campaignId!: string | null;

  @Column({ name: 'campaign_step_id', type: 'uuid', nullable: true })
  campaignStepId!: string | null;

  @Column({ name: 'from_number', type: 'varchar', length: 20 })
  fromNumber!: string;

  @Column({ name: 'to_number', type: 'varchar', length: 20 })
  toNumber!: string;

  @Column({ type: 'text' })
  body!: string;

  /** Telnyx message id (provider source of truth); links DLR callbacks back. */
  @Index({ unique: true })
  @Column({ name: 'provider_message_id', type: 'varchar', nullable: true })
  providerMessageId!: string | null;

  @Column({ name: 'failure_class', type: 'enum', enum: FailureClass, enumName: 'failure_class_enum', default: FailureClass.None })
  failureClass!: FailureClass;

  @Column({ name: 'failure_detail', type: 'text', nullable: true })
  failureDetail!: string | null;

  @Column({ name: 'segment_count', type: 'int', default: 1 })
  segmentCount!: number;

  @Column({ name: 'cost', type: 'numeric', precision: 12, scale: 6, nullable: true })
  cost!: string | null;

  @Column({ name: 'retry_count', type: 'int', default: 0 })
  retryCount!: number;

  @Column({ name: 'ab_variant', type: 'varchar', nullable: true })
  abVariant!: string | null;

  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt!: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt!: Date | null;
}
