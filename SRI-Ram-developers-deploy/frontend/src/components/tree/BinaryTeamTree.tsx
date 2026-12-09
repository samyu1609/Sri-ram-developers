import React, { useEffect, useMemo, useState } from 'react';
import { TeamMemberNode } from '../../types';
import { Badge, getStatusBadgeVariant } from '../common/Badge';
import { formatINR, formatNumber } from '../../utils/formatters';
import { Maximize2, Minus, Plus, UserCheck, Users } from 'lucide-react';
import { MAX_BINARY_LEVEL } from '../../services/teamService';
import { JOINING_FEE } from '../../services/referralCommission';
import { BRAND } from '@/config/theme';

const MAX_TREE_DEPTH = MAX_BINARY_LEVEL + 1;
const TREE_WIDTH = 1600;
const LEFT_GUTTER = 190;
const VIEW_WIDTH = TREE_WIDTH + LEFT_GUTTER + 24;
const ROW_GAP = 64;
const TOP_GUTTER = 40;

interface TreeSlot {
  depth: number;
  index: number;
  node: TeamMemberNode | null;
}

interface BinaryTeamTreeProps {
  rootNode: TeamMemberNode;
  onSelectMember?: (node: TeamMemberNode) => void;
  /** Leader portal: the Joining Fee / Joined Date boxes do not apply to a Leader's team, so they can be hidden. */
  compactHeader?: boolean;
  /** Optional ring colour per node (e.g. red for a member with an overdue payment). Null keeps the default look. */
  accentFor?: (node: TeamMemberNode) => string | null;
  /** Text for the root's "Sponsor" slot; defaults to the company head office. */
  rootSponsorLabel?: string;
}

const collectSlots = (
  node: TeamMemberNode | null | undefined,
  maxDepth: number,
  depth = 0,
  index = 0,
  slots: TreeSlot[] = []
): TreeSlot[] => {
  slots.push({ depth, index, node: node || null });
  if (depth >= maxDepth) return slots;

  collectSlots(node?.left, maxDepth, depth + 1, index * 2, slots);
  collectSlots(node?.right, maxDepth, depth + 1, index * 2 + 1, slots);
  return slots;
};

const countMembersInTree = (
  node: TeamMemberNode | null | undefined,
  binaryLevel: number
): number => {
  if (!node || binaryLevel > MAX_TREE_DEPTH) return 0;
  return (
    1 +
    countMembersInTree(node.left, binaryLevel + 1) +
    countMembersInTree(node.right, binaryLevel + 1)
  );
};

const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

export const BinaryTeamTree: React.FC<BinaryTeamTreeProps> = ({
  rootNode,
  onSelectMember,
  compactHeader = false,
  accentFor,
  rootSponsorLabel = 'Apex Head Office',
}) => {
  const [selectedNode, setSelectedNode] = useState<TeamMemberNode>(rootNode);
  const [zoom, setZoom] = useState(1);

  const rootBinaryLevel = rootNode.binaryLevel ?? 1;
  const remainingDepth = Math.max(0, MAX_TREE_DEPTH - rootBinaryLevel);
  const viewHeight = TOP_GUTTER + remainingDepth * ROW_GAP + 50;
  const slots = useMemo(
    () => collectSlots(rootNode, remainingDepth),
    [rootNode, remainingDepth]
  );
  const nodesByPosition = useMemo(
    () => new Map(slots.map((slot) => [`${slot.depth}-${slot.index}`, slot.node])),
    [slots]
  );

  useEffect(() => {
    setSelectedNode(rootNode);
    setZoom(1);
  }, [rootNode]);

  const selectMember = (node: TeamMemberNode) => {
    setSelectedNode(node);
    onSelectMember?.(node);
  };

  const xFor = (depth: number, index: number) =>
    LEFT_GUTTER + ((index + 0.5) * TREE_WIDTH) / 2 ** depth;
  const yFor = (depth: number) => TOP_GUTTER + depth * ROW_GAP;
  const radiusFor = (depth: number) =>
    Math.max(5, Math.min(22, (TREE_WIDTH / 2 ** depth) * 0.28));

  const selectedLevel = Math.max(0, (selectedNode.binaryLevel ?? 1) - 1);
  const downlineCount = Math.max(
    0,
    countMembersInTree(selectedNode, selectedNode.binaryLevel ?? 1) - 1
  );
  const rows = Array.from({ length: remainingDepth + 1 }, (_, depth) => {
    const members = slots.filter((slot) => slot.depth === depth && slot.node);
    const positionCount = depth === 0 ? 1 : 2 ** depth;
    const globalLevel = rootBinaryLevel + depth - 1;
    return { depth, members, positionCount, globalLevel };
  });

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-xl border border-emerald-200 bg-gradient-to-r from-brand-50 via-white to-brand-50 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-brand-800 border border-brand-500/60 flex items-center justify-center text-brand-500 font-semibold shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 truncate">{selectedNode.name}</h4>
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-[10px] font-bold text-emerald-900 uppercase">
                {selectedLevel === 0 ? 'Tree Root' : `Referral Level ${selectedLevel}`}
              </span>
              <Badge variant={getStatusBadgeVariant(selectedNode.status)} size="sm">
                {selectedNode.status}
              </Badge>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Member ID:{' '}
              <span className="text-slate-900 font-mono font-bold">{selectedNode.id}</span> · Sponsor:{' '}
              <span className="font-medium text-slate-800">
                {selectedNode.sponsorName || rootSponsorLabel}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">
              Downline
            </span>
            <span className="text-sm font-extrabold text-slate-900 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-700" />
              {formatNumber(downlineCount)}
            </span>
          </div>
          {!compactHeader && (
            <>
          <div>
            <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">
              Joining Fee
            </span>
            <span className="text-sm font-extrabold text-emerald-800">{formatINR(JOINING_FEE)}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] font-bold uppercase tracking-wider">
              Joined Date
            </span>
            <span className="text-sm font-semibold text-slate-800">{selectedNode.joinedDate}</span>
          </div>
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#f7faf8] shadow-inner overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full border-2 border-brand-500 bg-brand-800" />
              Active Member
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full border-2 border-amber-500 bg-amber-100" />
              Pending Verification
            </span>
            <span className="hidden sm:inline text-slate-400">|</span>
            <span className="hidden sm:inline text-slate-500 font-medium">
              Click any node to inspect branch metrics
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((value) => Math.max(1, Number((value - 0.25).toFixed(2))))}
              disabled={zoom <= 1}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-11 text-center text-[11px] font-mono font-bold text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))}
              disabled={zoom >= 3}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              disabled={zoom === 1}
              className="ml-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 text-[11px] font-semibold"
            >
              <Maximize2 className="w-3 h-3" /> Fit
            </button>
          </div>
        </div>

        <div className="overflow-auto custom-scrollbar max-h-[560px]">
          <svg
            viewBox={`0 0 ${VIEW_WIDTH} ${viewHeight}`}
            role="tree"
            aria-label={`Binary referral tree with ${remainingDepth} referral levels below the selected root`}
            className="block max-w-none"
            style={{ width: `${zoom * 100}%`, height: 'auto' }}
          >
            {rows.map(({ depth, positionCount, globalLevel, members }) => {
              const y = yFor(depth);
              const joinedCount = members.length;
              const openCount = Math.max(0, positionCount - joinedCount);
              const rowTitle = globalLevel <= 0 ? 'ROOT' : `LEVEL ${globalLevel}`;
              return (
                <g key={`level-${depth}`}>
                  <line
                    x1={LEFT_GUTTER}
                    y1={y + ROW_GAP / 2}
                    x2={VIEW_WIDTH - 12}
                    y2={y + ROW_GAP / 2}
                    stroke="rgba(22, 39, 86, 0.08)"
                    strokeWidth="1"
                  />
                  <text
                    x="14"
                    y={y - 7}
                    fill={depth === 0 ? BRAND[800] : '#334155'}
                    fontSize="14"
                    fontWeight="800"
                    letterSpacing="1"
                  >
                    {rowTitle}
                  </text>
                  <text x="14" y={y + 11} fill="#475569" fontSize="11" fontWeight="600">
                    {formatNumber(joinedCount)} / {formatNumber(positionCount)} joined
                  </text>
                  {openCount > 0 && (
                    <text x="14" y={y + 25} fill="#64748b" fontSize="10" fontWeight="500">
                      {formatNumber(openCount)} vacant
                    </text>
                  )}
                </g>
              );
            })}

            {slots.map(({ depth, index, node }) => {
              if (!node || depth === 0) return null;
              const parent = nodesByPosition.get(`${depth - 1}-${Math.floor(index / 2)}`);
              if (!parent) return null;
              return (
                <line
                  key={`edge-${depth}-${index}`}
                  x1={xFor(depth - 1, Math.floor(index / 2))}
                  y1={yFor(depth - 1) + radiusFor(depth - 1) * 0.72}
                  x2={xFor(depth, index)}
                  y2={yFor(depth) - radiusFor(depth) * 0.72}
                  stroke="rgba(22, 39, 86, 0.35)"
                  strokeWidth="2"
                />
              );
            })}

            {slots.map(({ depth, index, node }) => {
              if (!node) return null;
              const x = xFor(depth, index);
              const y = yFor(depth);
              const radius = radiusFor(depth);
              const isSelected = node.id === selectedNode.id;
              const showInitials = radius >= 13;
              const showName = depth <= 4 && radius >= 16;
              const memberLevel = Math.max(0, (node.binaryLevel ?? rootBinaryLevel + depth) - 1);
              const isPending = node.status === 'Pending';
              const accent = accentFor?.(node) ?? null;

              return (
                <g
                  key={node.id}
                  role="treeitem"
                  aria-label={`${node.name}, ${node.id}, ${memberLevel === 0 ? 'tree root' : `referral level ${memberLevel}`}`}
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => selectMember(node)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      selectMember(node);
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  <title>{`${node.name} · ${node.id} · Referral Level ${memberLevel}`}</title>
                  <circle cx={x} cy={y} r={radius + 5} fill="transparent" stroke="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={isSelected ? BRAND[500] : isPending ? '#fef3c7' : BRAND[800]}
                    stroke={isSelected ? BRAND[800] : accent ? accent : isPending ? '#d97706' : BRAND[500]}
                    strokeWidth={isSelected ? 3 : accent ? 3.5 : 2}
                  />
                  {showInitials && (
                    <text
                      x={x}
                      y={y + Math.max(3, radius * 0.26)}
                      textAnchor="middle"
                      fill={isSelected ? BRAND[800] : isPending ? '#92400e' : '#ffffff'}
                      fontSize={Math.min(13, radius * 0.74)}
                      fontWeight="700"
                      pointerEvents="none"
                    >
                      {getInitials(node.name)}
                    </text>
                  )}
                  {showName && (
                    <text
                      x={x}
                      y={y + radius + 14}
                      textAnchor="middle"
                      fill={isSelected ? BRAND[800] : '#1e293b'}
                      fontSize="11"
                      fontWeight={isSelected ? '800' : '600'}
                      pointerEvents="none"
                    >
                      {node.name.length > 19 ? `${node.name.slice(0, 17)}…` : node.name}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};
