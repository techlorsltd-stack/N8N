import { Column, Entity, Index, JoinTable, ManyToMany, OneToMany } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ConsentStatus } from './enums';
import { Tag } from './tag.entity';
import { Message } from './message.entity';

/**
 * Contact / lead. Phone (E.164) is the deduplication primary key — unique index.
 * Consent + opt-out tracking lives here and is the compliance layer's anchor.
 */
@Entity('contacts')
export class Contact extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20 })
  phone!: string; // E.164, e.g. +14155550123

  @Column({ type: 'varchar', length: 2, nullable: true })
  country!: string | null; // ISO 3166-1 alpha-2

  @Column({ name: 'first_name', type: 'varchar', nullable: true })
  firstName!: string | null;

  @Column({ name: 'last_name', type: 'varchar', nullable: true })
  lastName!: string | null;

  @Column({ type: 'varchar', nullable: true })
  company!: string | null;

  @Column({ name: 'consent_status', type: 'enum', enum: ConsentStatus, enumName: 'consent_status_enum', default: ConsentStatus.Unknown })
  consentStatus!: ConsentStatus;

  @Column({ name: 'opted_out_at', type: 'timestamptz', nullable: true })
  optedOutAt!: Date | null;

  /** Arbitrary user-defined fields available as personalization variables. */
  @Column({ name: 'custom_fields', type: 'jsonb', default: {} })
  customFields!: Record<string, unknown>;

  @ManyToMany(() => Tag, (tag) => tag.contacts, { cascade: false })
  @JoinTable({ name: 'contact_tags' })
  tags!: Tag[];

  @OneToMany(() => Message, (m) => m.contact)
  messages!: Message[];
}
