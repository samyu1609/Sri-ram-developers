import { Customer, User } from '../types';
import { customerService } from '../services/customerService';

/**
 * Resolves the registered customer profile associated with the currently signed-in user
 * strictly by customerId or email (no fallback to demo/arbitrary records).
 */
export const resolveSignedInCustomer = async (
  user: User | null | undefined
): Promise<Customer | null> => {
  if (!user) return null;
  const allCustomers = await customerService.getAllCustomers();
  if (user.customerId) {
    const byId = allCustomers.find((c) => c.id === user.customerId);
    if (byId) return byId;
  }
  const normalizedEmail = user.email?.trim().toLowerCase();
  if (normalizedEmail) {
    const byEmail = allCustomers.find((c) => c.email.trim().toLowerCase() === normalizedEmail);
    if (byEmail) return byEmail;
  }
  return null;
};
