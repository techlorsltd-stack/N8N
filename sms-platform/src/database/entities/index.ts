import { Agent } from './agent.entity';
import { AuditLog } from './audit-log.entity';
import { AutomationRule } from './automation-rule.entity';
import { Campaign } from './campaign.entity';
import { CampaignStep } from './campaign-step.entity';
import { Contact } from './contact.entity';
import { Conversation } from './conversation.entity';
import { ConversationNote } from './conversation-note.entity';
import { Message } from './message.entity';
import { MessageTemplate } from './message-template.entity';
import { Segment } from './segment.entity';
import { SenderNumber } from './sender-number.entity';
import { Suppression } from './suppression.entity';
import { Tag } from './tag.entity';

export const entities = [
  Agent,
  AuditLog,
  AutomationRule,
  Campaign,
  CampaignStep,
  Contact,
  Conversation,
  ConversationNote,
  Message,
  MessageTemplate,
  Segment,
  SenderNumber,
  Suppression,
  Tag,
];

export {
  Agent,
  AuditLog,
  AutomationRule,
  Campaign,
  CampaignStep,
  Contact,
  Conversation,
  ConversationNote,
  Message,
  MessageTemplate,
  Segment,
  SenderNumber,
  Suppression,
  Tag,
};
export * from './enums';
