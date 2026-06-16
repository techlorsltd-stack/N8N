import { Injectable } from '@nestjs/common';
import { Contact } from '../../database/entities';

const VARIABLE_RE = /\{\{\s*([\w.]+)\s*\}\}/g;

/**
 * Renders `{{firstName}}` style templates against a contact. Standard fields are
 * resolved first, then anything in customFields. Unknown variables render empty.
 */
@Injectable()
export class PersonalizationService {
  /** Extract the variable names referenced by a template body. */
  extractVariables(body: string): string[] {
    const found = new Set<string>();
    for (const match of body.matchAll(VARIABLE_RE)) {
      found.add(match[1]);
    }
    return [...found];
  }

  render(body: string, contact: Contact): string {
    const base: Record<string, unknown> = {
      firstName: contact.firstName ?? '',
      lastName: contact.lastName ?? '',
      company: contact.company ?? '',
      phone: contact.phone,
      country: contact.country ?? '',
      ...contact.customFields,
    };
    return body.replace(VARIABLE_RE, (_full, key: string) => {
      const value = base[key];
      return value === undefined || value === null ? '' : String(value);
    });
  }
}
