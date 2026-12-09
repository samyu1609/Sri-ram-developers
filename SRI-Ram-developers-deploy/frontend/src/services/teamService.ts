import { TeamMemberNode, MembershipLevel } from '../types';
import { referralsApi } from './api';

export const MAX_BINARY_LEVEL = 7;

const countTreeNodes = (node?: TeamMemberNode | null): number => {
  if (!node) return 0;
  return 1 + countTreeNodes(node.left) + countTreeNodes(node.right);
};

const mapStatusValue = (rawStatus?: string) => {
  const s = String(rawStatus || 'PENDING').toUpperCase();
  if (['PENDING', 'KYC_VERIFIED', 'ACTIVE', 'BOOKED', 'COMPLETED'].includes(s)) {
    return s as TeamMemberNode['status'];
  }
  if (s === 'VERIFIED') return 'KYC_VERIFIED';
  return 'PENDING';
};

const mapApiNode = (raw: any, depth = 1): TeamMemberNode | null => {
  if (!raw || typeof raw !== 'object') return null;
  const left = mapApiNode(raw.left, depth + 1);
  const right = mapApiNode(raw.right, depth + 1);
  const children = Array.isArray(raw.children)
    ? (raw.children.map((c: any) => mapApiNode(c, depth + 1)).filter(Boolean) as TeamMemberNode[])
    : [];
  const stage = typeof raw.stage === 'number' ? raw.stage : depth;
  const status = mapStatusValue(raw.profile_status || raw.status);
  const leftCount = typeof raw.left_count === 'number' ? raw.left_count : countTreeNodes(left);
  const rightCount = typeof raw.right_count === 'number' ? raw.right_count : countTreeNodes(right);

  return {
    id: String(raw.member_id || raw.id),
    buyerId: raw.buyer_id ? String(raw.buyer_id) : undefined,
    memberCode: raw.member_id ? String(raw.member_id) : undefined,
    name: raw.name || raw.full_name || 'Buyer',
    phone: raw.phone || undefined,
    binaryLevel: stage,
    level: (raw.tier || 'Direct Buyer') as MembershipLevel,
    planName: raw.plan_name || undefined,
    status,
    profileStatus: raw.profile_status || status,
    kycStatus: raw.kyc_status || undefined,
    nodeType: raw.node_type || 'BUYER',
    joinedDate: raw.created_at ? String(raw.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10),
    totalInvestment: Number(raw.total_investment || 0),
    teamSize:
      typeof raw.total_downline === 'number'
        ? raw.total_downline
        : Math.max(leftCount + rightCount, children.length),
    leftCount,
    rightCount,
    sponsorId: raw.sponsor_id ? String(raw.sponsor_id) : undefined,
    sponsorName: raw.sponsor_name || 'Sponsor not linked',
    assignedAgentName: raw.assigned_agent_name || undefined,
    allocatedPlot: raw.allocated_plot || undefined,
    allocatedStage: raw.allocated_stage || undefined,
    left,
    right,
    children,
  };
};

const findNode = (node: TeamMemberNode | null | undefined, query: string): TeamMemberNode | null => {
  if (!node) return null;
  const q = query.trim().toLowerCase();
  if (
    node.id.toLowerCase() === q ||
    (node.buyerId && node.buyerId.toLowerCase() === q) ||
    (node.memberCode && node.memberCode.toLowerCase() === q) ||
    (node.phone && node.phone.toLowerCase().includes(q)) ||
    node.name.toLowerCase().includes(q)
  ) {
    return node;
  }
  const fromLeft = findNode(node.left, q);
  if (fromLeft) return fromLeft;
  const fromRight = findNode(node.right, q);
  if (fromRight) return fromRight;
  for (const ch of node.children || []) {
    const found = findNode(ch, q);
    if (found) return found;
  }
  return null;
};

const findNodeLevel = (
  node: TeamMemberNode | null | undefined,
  query: string,
  depth = 0
): number | null => {
  if (!node) return null;
  const q = query.trim().toLowerCase();
  if (
    node.id.toLowerCase() === q ||
    (node.buyerId && node.buyerId.toLowerCase() === q) ||
    (node.memberCode && node.memberCode.toLowerCase() === q) ||
    node.name.toLowerCase() === q
  ) {
    return node.binaryLevel ?? depth + 1;
  }
  const leftLevel = findNodeLevel(node.left, query, depth + 1);
  if (leftLevel !== null) return leftLevel;
  const rightLevel = findNodeLevel(node.right, query, depth + 1);
  if (rightLevel !== null) return rightLevel;
  for (const ch of node.children || []) {
    const found = findNodeLevel(ch, query, depth + 1);
    if (found !== null) return found;
  }
  return null;
};

const countNodesAtDepth = (
  node: TeamMemberNode | null | undefined,
  targetDepth: number,
  currentDepth = 0
): number => {
  if (!node || currentDepth > targetDepth) return 0;
  if (currentDepth === targetDepth) return 1;
  if (node.children && node.children.length > 0) {
    return node.children.reduce(
      (sum, child) => sum + countNodesAtDepth(child, targetDepth, currentDepth + 1),
      0
    );
  }
  return (
    countNodesAtDepth(node.left, targetDepth, currentDepth + 1) +
    countNodesAtDepth(node.right, targetDepth, currentDepth + 1)
  );
};

export const teamService = {
  getRootTree: async (): Promise<TeamMemberNode | null> => {
    try {
      const res = await referralsApi.getAdminTree({ depth: MAX_BINARY_LEVEL });
      if (res?.data && res.data.id) {
        return mapApiNode(res.data, 1);
      }
    } catch {
      // Customer/member scope falls back to personal tree
    }

    try {
      const res = await referralsApi.getTree({ depth: MAX_BINARY_LEVEL });
      if (res?.data && res.data.id) {
        return mapApiNode(res.data, 1);
      }
    } catch {
      // Fall back to customer list tree if unauthenticated
    }

    return null;
  },

  searchMemberTree: async (query: string): Promise<TeamMemberNode | null> => {
    const cleaned = query.trim();
    if (!cleaned) return teamService.getRootTree();

    try {
      const check = await referralsApi.checkSponsor(cleaned);
      if (check?.data?.valid && check.data.sponsor_id) {
        const res = await referralsApi.getAdminTree({
          root_user_id: String(check.data.sponsor_id),
          depth: MAX_BINARY_LEVEL,
        });
        if (res?.data?.id) return mapApiNode(res.data, 1);
      }
    } catch {
      // Fall back to client-side subtree match
    }

    const root = await teamService.getRootTree();
    if (!root) return null;
    return findNode(root, cleaned);
  },

  getMemberBinaryLevel: async (memberId: string): Promise<number | null> => {
    const root = await teamService.getRootTree();
    if (!root) return null;
    return findNodeLevel(root, memberId, 0);
  },

  getTeamProgressionStages: (rootTree?: TeamMemberNode | null) => {
    return Array.from({ length: MAX_BINARY_LEVEL }, (_, index) => {
      const level = index + 1;
      const membersExpected = 2 ** level;
      const membersCurrent = rootTree ? countNodesAtDepth(rootTree, level, 0) : 0;

      return {
        stage: level,
        membersExpected,
        membersCurrent,
        fillRate: Number(((membersCurrent / membersExpected) * 100).toFixed(1)),
        label: `Tier ${level}`,
      };
    });
  },
};
