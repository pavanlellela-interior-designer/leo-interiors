export function parseContact(value: string): {
  email: string | null;
  phone: string | null;
} | null {
  const contact = value.trim();
  if (
    contact.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
  ) {
    return { email: contact, phone: null };
  }

  const digits = contact.match(/\d/g) ?? [];
  if (
    contact.length <= 40 &&
    /^[+()\d\s.-]+$/.test(contact) &&
    digits.length >= 10
  ) {
    return { email: null, phone: contact };
  }
  return null;
}
