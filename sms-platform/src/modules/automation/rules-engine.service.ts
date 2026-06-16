import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AutomationRule,
  AutomationTrigger,
  ConversationStatus,
} from '../../database/entities';
import { AuditService } from '../audit/audit.service';
import { ComplianceService } from '../compliance/compliance.service';
import { ContactsService } from '../contacts/contacts.service';
import { InboxService } from '../inbox/inbox.service';
import { OutboundService } from '../delivery/outbound.service';

/** Normalised context a rule is evaluated against. */
export interface RuleContext {
  trigger: AutomationTrigger;
  from: string;
  body: string;
  keyword: string | null;
  campaignId: string | null;
  conversationId: string | null;
  contactId: string | null;
  country: string | null;
  [key: string]: unknown;
}

type Condition = { field: string; op: string; value: unknown };
type Action = { type: string; [key: string]: unknown };

/**
 * Interprets stored AutomationRules. Conditions are ANDed; the first matching
 * rules (by priority) fire their actions. Built-in STOP/START is handled
 * separately in compliance, so rules here cover funnel logic, routing, tagging.
 */
@Injectable()
export class RulesEngineService {
  private readonly logger = new Logger(RulesEngineService.name);

  constructor(
    @InjectRepository(AutomationRule)
    private readonly rules: Repository<AutomationRule>,
    private readonly outbound: OutboundService,
    private readonly compliance: ComplianceService,
    private readonly inbox: InboxService,
    private readonly contacts: ContactsService,
    private readonly audit: AuditService,
  ) {}

  async run(ctx: RuleContext): Promise<void> {
    const candidates = await this.rules.find({
      where: { trigger: ctx.trigger, enabled: true },
      order: { priority: 'ASC' },
    });
    for (const rule of candidates) {
      if (rule.campaignId && rule.campaignId !== ctx.campaignId) continue;
      if (!this.matches(rule.conditions as Condition[], ctx)) continue;
      this.logger.log(`Rule "${rule.name}" matched for ${ctx.from}`);
      await this.execute(rule.actions as Action[], ctx);
      await this.audit.record({
        action: 'rule.fired',
        entityType: 'automation_rule',
        entityId: rule.id,
        payload: { from: ctx.from, trigger: ctx.trigger },
      });
    }
  }

  private matches(conditions: Condition[], ctx: RuleContext): boolean {
    return conditions.every((c) => {
      const actual = ctx[c.field];
      const left = typeof actual === 'string' ? actual.toLowerCase() : actual;
      const right = typeof c.value === 'string' ? c.value.toLowerCase() : c.value;
      switch (c.op) {
        case 'equals':
          return left === right;
        case 'not_equals':
          return left !== right;
        case 'contains':
          return typeof left === 'string' && left.includes(String(right));
        case 'starts_with':
          return typeof left === 'string' && left.startsWith(String(right));
        case 'in':
          return Array.isArray(c.value) && c.value.map((v) => String(v).toLowerCase()).includes(String(left));
        default:
          return false;
      }
    });
  }

  private async execute(actions: Action[], ctx: RuleContext): Promise<void> {
    for (const action of actions) {
      try {
        await this.runAction(action, ctx);
      } catch (err) {
        this.logger.error(`Action ${action.type} failed: ${(err as Error).message}`);
      }
    }
  }

  private async runAction(action: Action, ctx: RuleContext): Promise<void> {
    switch (action.type) {
      case 'reply':
        await this.outbound.send({
          to: ctx.from,
          body: String(action.body ?? ''),
          contactId: ctx.contactId,
          conversationId: ctx.conversationId,
        });
        break;
      case 'opt_out':
        await this.compliance.optOut(ctx.from, 'rule', ctx.conversationId ?? undefined);
        break;
      case 'opt_in':
        await this.compliance.optIn(ctx.from, ctx.conversationId ?? undefined);
        break;
      case 'tag':
        if (ctx.contactId) {
          const contact = await this.contacts.findOne(ctx.contactId);
          if (contact) {
            await this.contacts.upsert({ phone: contact.phone, tags: [String(action.tag)] });
          }
        }
        break;
      case 'assign':
        if (ctx.conversationId) {
          await this.inbox.assign(ctx.conversationId, (action.agentId as string) ?? null, (action.teamId as string) ?? null);
        }
        break;
      case 'set_status':
        if (ctx.conversationId) {
          await this.inbox.setStatus(ctx.conversationId, action.status as ConversationStatus);
        }
        break;
      case 'add_label':
        if (ctx.conversationId) {
          await this.inbox.addLabel(ctx.conversationId, String(action.label));
        }
        break;
      default:
        this.logger.warn(`Unknown action type: ${action.type}`);
    }
  }
}
