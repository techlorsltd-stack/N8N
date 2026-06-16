import { Contact } from '../../database/entities';
import { PersonalizationService } from './personalization.service';

describe('PersonalizationService', () => {
  const service = new PersonalizationService();

  const contact = (overrides: Partial<Contact> = {}): Contact =>
    ({
      phone: '+14155550123',
      firstName: 'Ada',
      lastName: 'Lovelace',
      company: 'Analytical Engines',
      country: 'US',
      customFields: { plan: 'pro' },
      ...overrides,
    }) as Contact;

  it('renders standard + custom fields', () => {
    const out = service.render('Hi {{firstName}} at {{company}} ({{plan}})', contact());
    expect(out).toBe('Hi Ada at Analytical Engines (pro)');
  });

  it('renders unknown variables as empty strings', () => {
    expect(service.render('Hello {{missing}}!', contact())).toBe('Hello !');
  });

  it('extracts referenced variable names', () => {
    expect(service.extractVariables('{{firstName}} {{company}} {{firstName}}')).toEqual([
      'firstName',
      'company',
    ]);
  });
});
