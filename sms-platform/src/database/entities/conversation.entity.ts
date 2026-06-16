import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ConversationStatus } from './enums';
import { Message } from './message.entity';

/**
 * A threaded conversation with one contact (the Unibox unit). Inbound replies
 * and the outbound messages to that contact share a conversation. State here is
 * the single source of truth for inbox status and assignment.
 */
@Entity('conversations')
export class Conversation extends BaseEntity {
  @Index({ unique: true })
  @Column({ name: 'contact_id', type: 'uuid' })
  contactId!: string;

  /** The platform number this contact is talking to (sender pairing). */
  @Column({ name: 'channel_number', type: 'varchar', length: 20 })
  channelNumber!: string;

  @Column({ type: 'enum', enum: ConversationStatus, enumName: 'conversation_status_enum', default: ConversationStatus.Open })
  status!: ConversationStatus;

  @Index()
  @Column({ name: 'assigned_agent_id', type: 'uuid', nullable: true })
  assignedAgentId!: string | null;

  @Column({ name: 'assigned_team_id', type: 'uuid', nullable: true })
  assignedTeamId!: string | null;

  @Column({ type: 'jsonb', default: [] })
  labels!: string[];

  @Column({ name: 'last_message_at', type: 'timestamptz', nullable: true })
  lastMessageAt!: Date | null;

  @Column({ name: 'last_inbound_at', type: 'timestamptz', nullable: true })
  lastInboundAt!: Date | null;

  /** First agent response timestamp, for SLA / first-response-time metrics. */
  @Column({ name: 'first_response_at', type: 'timestamptz', nullable: true })
  firstResponseAt!: Date | null;

  @OneToMany(() => Message, (m) => m.conversation)
  messages!: Message[];
}
