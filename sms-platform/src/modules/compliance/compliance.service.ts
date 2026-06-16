import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ConsentStatus, Contact, Suppression } from '../../database/entities';
import { AuditService } from '../audit/audit.service';
import { SmsEvents } from '../../common/events/sms-events';

/**
 * The hard compliance gate: global STOP/suppression list plus opt-in/opt-out
 * state on contacts. Every outbound send is filtered through `isSuppressed`
 * before it can be enqueued.
 */
@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);

  /** Inbound keywords that immediately suppress a number. */
  static readonly STOP_KEYWORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'OPTOUT'];
  /** Inbound keywords that re-subscribe a previously opted-out number. */
  static readonly START_KEYWORDS = ['START', 'UNSTOP', 'YES', 'OPTIN'];

  constructor(
    @InjectRepository(Suppression)
    private readonly suppressions: Repository<Suppression>,
    @InjectRepository(Contact)
    private readonly contacts: Repository<Contact>,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  async isSuppressed(phone: string): Promise<boolean> {
    const count = await this.suppressions.count({ where: { phone } });
    return count > 0;
  }

  /** Batch variant for bulk send filtering — returns the suppressed subset. */
  async filterSuppressed(phones: string[]): Promise<Set<string>> {
    if (phones.length === 0) return new Set();
    const rows = await this.suppressions.find({
      where: { phone: In(phones) },
      select: ['phone'],
    });
    return new Set(rows.map((r) => r.phone));
  }

  /** Add to the global STOP list (idempotent) and flag any matching contact. */
  async optOut(phone: string, reason = 'stop_keyword', source?: string): Promise<void> {
    const existing = await this.suppressions.findOne({ where: { phone } });
    if (!existing) {
      await this.suppressions.insert({ phone, reason, source: source ?? null });
    }
    await this.contacts.update(
      { phone },
      { consentStatus: ConsentStatus.OptedOut, optedOutAt: new Date() },
    );
    await this.audit.record({
      action: 'contact.opted_out',
      entityType: 'contact',
      payload: { phone, reason, source },
    });
    this.events.emit(SmsEvents.ContactOptedOut, { phone, reason });
    this.logger.log(`Opted out ${phone} (${reason})`);
  }

  /** Remove from suppression list and mark the contact opted-in. */
  async optIn(phone: string, source?: string): Promise<void> {
    await this.suppressions.delete({ phone });
    await this.contacts.update(
      { phone },
      { consentStatus: ConsentStatus.OptedIn, optedOutAt: null },
    );
    await this.audit.record({
      action: 'contact.opted_in',
      entityType: 'contact',
      payload: { phone, source },
    });
    this.events.emit(SmsEvents.ContactOptedIn, { phone });
  }

  /** Classify an inbound body's first token against STOP/START keyword sets. */
  classifyKeyword(body: string): 'stop' | 'start' | null {
    const first = body.trim().split(/\s+/)[0]?.toUpperCase() ?? '';
    if (ComplianceService.STOP_KEYWORDS.includes(first)) return 'stop';
    if (ComplianceService.START_KEYWORDS.includes(first)) return 'start';
    return null;
  }
}
