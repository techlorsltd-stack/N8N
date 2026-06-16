import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

/** Internal-only note on a conversation timeline (not sent to the contact). */
@Entity('conversation_notes')
export class ConversationNote extends BaseEntity {
  @Index()
  @Column({ name: 'conversation_id', type: 'uuid' })
  conversationId!: string;

  @Column({ name: 'author_id', type: 'uuid', nullable: true })
  authorId!: string | null;

  @Column({ type: 'text' })
  body!: string;
}
