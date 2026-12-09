import React, { useMemo } from 'react';
import { BinaryTeamTree } from '@/components/tree/BinaryTeamTree';
import { usePt } from '@/components/portal';
import type { TeamMemberNode } from '@/types';
import type { PaymentHealth, TeamNode, TeamTree } from '@/services/leaderTeamService';

/**
 * Leader portal - the binary-tree DIAGRAM (Phase 27 part 2).
 * Wires the existing `BinaryTeamTree` to the Leader's real team (`GET /leader/team/tree`):
 *   Leader (root)  ->  LEFT / RIGHT member  ->  their LEFT / RIGHT members ... down to level 7.
 * Click a node -> `onOpenMember(registration_id)` opens the same member detail drawer as the other tabs.
 * A Leader can have more than two direct members when the Admin unlocks extra slots; the diagram shows the first
 * LEFT and first RIGHT one and says how many more exist (all of them are in the List and Directory tabs).
 */
const HEALTH_RING: Partial<Record<PaymentHealth, string>> = { OVERDUE: '#e11d48', COMPLETED: '#2563eb' };

export interface DiagramNodeMeta {
  health: PaymentHealth;
}

const toNode = (n: TeamNode, sponsor: string, metaById: Map<string, DiagramNodeMeta>): TeamMemberNode => {
  const kids = n.children;
  const left = kids.find((c) => c.side === 'LEFT') ?? null;
  const right = kids.find((c) => c.side === 'RIGHT') ?? null;
  const id = n.member_login_id ?? n.registration_id;
  metaById.set(id, { health: n.money.health });
  return {
    id,
    buyerId: n.registration_id,                    // the real key used to open the detail drawer
    name: n.full_name,
    binaryLevel: n.level + 1,                      // BinaryTeamTree counts the Leader (root) as level 1
    level: `L${n.level}`,
    status: 'Active',
    joinedDate: '-',
    totalInvestment: 0,
    teamSize: n.descendants,
    sponsorName: sponsor,
    left: left ? toNode(left, n.full_name, metaById) : null,
    right: right ? toNode(right, n.full_name, metaById) : null,
  };
};

export const buildLeaderRoot = (tree: TeamTree): { root: TeamMemberNode; extraDirect: number; meta: Map<string, DiagramNodeMeta> } => {
  const meta = new Map<string, DiagramNodeMeta>();
  const leaderName = tree.leader.full_name || tree.leader.login_id;
  const left = tree.children.find((c) => c.side === 'LEFT') ?? null;
  const right = tree.children.find((c) => c.side === 'RIGHT') ?? null;
  const shown = (left ? 1 : 0) + (right ? 1 : 0);
  const root: TeamMemberNode = {
    id: tree.leader.login_id,
    name: leaderName,
    binaryLevel: 1,
    level: 'LEADER',
    status: 'Active',
    joinedDate: '-',
    totalInvestment: 0,
    teamSize: tree.summary.members,
    sponsorName: 'Sri Ram Developers',
    left: left ? toNode(left, leaderName, meta) : null,
    right: right ? toNode(right, leaderName, meta) : null,
  };
  return { root, extraDirect: Math.max(0, tree.children.length - shown), meta };
};

export const LeaderTeamDiagram: React.FC<{ tree: TeamTree; onOpenMember: (registrationId: string) => void }> = ({ tree, onOpenMember }) => {
  const { pt } = usePt();
  const built = useMemo(() => buildLeaderRoot(tree), [tree]);
  return (
    <div className="space-y-3">
      <BinaryTeamTree
        rootNode={built.root}
        compactHeader
        rootSponsorLabel={pt('portal.team.diagram.company', 'Sri Ram Developers')}
        accentFor={(node) => HEALTH_RING[built.meta.get(node.id)?.health as PaymentHealth] ?? null}
        onSelectMember={(node) => { if (node.buyerId) onOpenMember(node.buyerId); }}
      />
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-rose-600" />{pt('portal.team.health.overdue', 'Overdue')}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-blue-600" />{pt('portal.team.health.completed', 'Fully paid')}</span>
        <span>{pt('portal.team.diagram.hint', 'Click a member to open the details. Vacant places are shown as empty.')}</span>
      </p>
      {built.extraDirect > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {pt('portal.team.diagram.extra', '{n} more direct member(s) were placed in extra slots opened by the Admin. They are not drawn here; see the List and Directory tabs.', { n: built.extraDirect })}
        </p>
      )}
    </div>
  );
};

export default LeaderTeamDiagram;
