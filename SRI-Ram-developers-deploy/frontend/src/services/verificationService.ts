import {
  Customer,
  VerificationCase,
  VerificationDocument,
  VerificationDocumentStatus,
  VerificationStatus,
} from '../types';
import { getActiveActor, readStoredList, writeStoredList } from '../utils/cleanStorage';
import { customerService } from './customerService';

const STORAGE_KEY = 'src_admin_kyc_cases';

const mapDocStatus = (status: VerificationStatus): VerificationDocumentStatus => {
  if (status === 'Verified') return 'Verified';
  if (status === 'Pending Review') return 'Received';
  if (status === 'Needs Update') return 'Needs Update';
  return 'Missing';
};

const makeDocuments = (
  customer: Customer,
  status: VerificationStatus
): VerificationDocument[] => {
  const docStatus = mapDocStatus(status);
  return [
    {
      type: 'PAN Card',
      reference: customer.panNumber || 'Not Provided',
      status: customer.panNumber ? docStatus : 'Missing',
    },
    {
      type: 'Address Proof',
      reference: customer.aadhaarNumber
        ? `Aadhaar (${customer.aadhaarNumber.slice(-4).padStart(customer.aadhaarNumber.length, '*')})`
        : 'Not Provided',
      status: customer.aadhaarNumber ? docStatus : 'Missing',
    },
    {
      type: 'Member Photo',
      reference: customer.status === 'Verified' || status === 'Pending Review' ? `${customer.id}-KYC` : 'Pending Upload',
      status: docStatus,
    },
  ];
};

const deriveCaseFromCustomer = (customer: Customer): VerificationCase => {
  const status: VerificationStatus =
    customer.status === 'Verified'
      ? 'Verified'
      : customer.panNumber || customer.aadhaarNumber
      ? 'Pending Review'
      : 'Not Started';

  const submittedAt =
    status !== 'Not Started' ? new Date(customer.joinedDate).toISOString() : undefined;

  return {
    id: `KYC-${customer.id.slice(-4)}`,
    customerId: customer.id,
    customerName: customer.name,
    membershipLevel: customer.membershipLevel,
    status,
    submittedAt,
    documents: makeDocuments(customer, status),
  };
};

const syncCasesWithCustomers = async (): Promise<VerificationCase[]> => {
  const [customers, stored] = await Promise.all([
    customerService.getAllCustomers(),
    Promise.resolve(readStoredList<VerificationCase>(STORAGE_KEY)),
  ]);

  const byCustomer = new Map<string, VerificationCase>();
  for (const item of stored) {
    byCustomer.set(item.customerId, item);
  }

  return customers.map((customer) => byCustomer.get(customer.id) || deriveCaseFromCustomer(customer));
};

const persistCases = (cases: VerificationCase[]) => writeStoredList(STORAGE_KEY, cases);

export const verificationService = {
  getAll: async (): Promise<VerificationCase[]> => {
    const cases = await syncCasesWithCustomers();
    const order: Record<VerificationStatus, number> = {
      'Pending Review': 0,
      'Needs Update': 1,
      'Not Started': 2,
      Verified: 3,
    };
    return [...cases].sort((a, b) => order[a.status] - order[b.status]);
  },

  updateStatus: async (
    id: string,
    status: 'Verified' | 'Needs Update',
    note?: string,
    reviewer: string = getActiveActor().name
  ): Promise<VerificationCase> => {
    const cases = await syncCasesWithCustomers();
    const index = cases.findIndex((item) => item.id === id);
    if (index === -1) throw new Error('Verification record not found');

    const current = cases[index];
    const updated: VerificationCase = {
      ...current,
      status,
      submittedAt: current.submittedAt || new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      reviewedBy: reviewer,
      reviewNote: note?.trim() || undefined,
      documents: current.documents.map((document, documentIndex) => ({
        ...document,
        status: status === 'Verified' ? 'Verified' : documentIndex === 0 ? 'Needs Update' : document.status,
      })),
    };

    cases[index] = updated;
    persistCases(cases);
    return updated;
  },

  recordSubmission: async (id: string): Promise<VerificationCase> => {
    const cases = await syncCasesWithCustomers();
    const index = cases.findIndex((item) => item.id === id);
    if (index === -1) throw new Error('Verification record not found');

    const updated: VerificationCase = {
      ...cases[index],
      status: 'Pending Review',
      submittedAt: new Date().toISOString(),
      reviewedAt: undefined,
      reviewedBy: undefined,
      reviewNote: undefined,
      documents: cases[index].documents.map((document) => ({
        ...document,
        status: 'Received',
      })),
    };

    cases[index] = updated;
    persistCases(cases);
    return updated;
  },
};
