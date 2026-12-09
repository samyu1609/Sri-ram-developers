import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  GitFork,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  UserCheck,
  ChevronDown,
  ChevronRight,
  Shield,
  Layers,
  Phone,
  Mail,
  Calendar,
  X,
  ArrowRight,
  User,
  MapPin,
  Award,
} from 'lucide-react';
import { referralsApi } from '@/services/api';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useLanguage } from '@/context/LanguageContext';

interface TreeNodeData {
  id: string;
  buyer_id?: string | null;
  name: string;
  phone?: string | null;
  email?: string;
  member_id: string;
  stage: number;
  tier: string;
  plan_name: string;
  status: string;
  profile_status?: string;
  kyc_status?: string;
  node_type?: 'COMPANY' | 'RERA_AGENT' | 'BUYER';
  allocated_plot?: string | null;
  allocated_stage?: string | null;
  assigned_agent_name?: string | null;
  created_at?: string;
  left_count?: number;
  right_count?: number;
  total_downline?: number;
  total_direct?: number;
  left?: TreeNodeData | null;
  right?: TreeNodeData | null;
  children?: TreeNodeData[];
  has_children?: boolean;
}

export const AdminMemberTree: React.FC = () => {
  const { t, language } = useLanguage();
  const [selectedRootId, setSelectedRootId] = useState<string | undefined>(undefined);
  const [searchCode, setSearchCode] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [depth, setDepth] = useState(3);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // Fetch tree data
  const {
    data: treeResponse,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['adminTree', selectedRootId, depth],
    queryFn: () => referralsApi.getAdminTree({ root_user_id: selectedRootId, depth }),
  });

  // Fetch member details for drawer
  const {
    data: memberDetailResponse,
    isLoading: isMemberLoading,
  } = useQuery({
    queryKey: ['memberDetail', selectedUserId],
    queryFn: () => (selectedUserId ? referralsApi.getMemberDetail(selectedUserId) : null),
    enabled: !!selectedUserId,
  });

  const treeData: TreeNodeData | undefined = treeResponse?.data;
  const memberDetail = memberDetailResponse?.data;

  // Search sponsor/member to set root
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) return;
    try {
      const res = await referralsApi.checkSponsor(searchCode.trim());
      if (res.data?.valid && res.data?.sponsor_id) {
        setSelectedRootId(res.data.sponsor_id);
      } else {
        alert(language === 'ta' ? 'உறுப்பினர் கிடைக்கவில்லை!' : (language === 'hi' ? 'इस कोड/फ़ोन से कोई सदस्य नहीं मिला' : 'Member not found with this code/phone'));
      }
    } catch (err: any) {
      alert(err.message || 'Search failed');
    }
  };

  const handleReset = () => {
    setSelectedRootId(undefined);
    setSearchCode('');
    setZoomLevel(1);
    setDepth(3);
  };

  // Node Component for Tree View
  const renderNode = (node: TreeNodeData | null | undefined, side?: 'left' | 'right') => {
    if (!node) {
      return (
        <div className="flex flex-col items-center">
          <div className="w-32 py-3 px-2 rounded-xl border border-dashed border-navy-200 bg-navy-50/40 text-center text-xs text-navy-400">
            {side === 'left' ? (language === 'ta' ? 'இடது புறம் காலி' : (language === 'hi' ? 'खाली बायाँ नोड' : 'Empty Left Node')) : (language === 'ta' ? 'வலது புறம் காலி' : (language === 'hi' ? 'खाली दायाँ नोड' : 'Empty Right Node'))}
          </div>
        </div>
      );
    }

    const isRoot = !side;
    const effectiveStatus = String(node.profile_status || node.status || 'PENDING').toUpperCase();
    const statusPalette: Record<string, string> = {
      COMPLETED: 'border-emerald-600 bg-emerald-50 text-emerald-950',
      BOOKED: 'border-teal-500 bg-teal-50/70 text-teal-950',
      ACTIVE: 'border-emerald-500 bg-emerald-50/80 text-emerald-950',
      KYC_VERIFIED: 'border-cyan-500 bg-cyan-50/70 text-cyan-950',
      PENDING: 'border-amber-400 bg-amber-50/70 text-amber-950',
    };

    const badgeColor =
      node.node_type === 'COMPANY'
        ? 'border-[#065f46] bg-[#ecfdf5] text-[#042017]'
        : node.node_type === 'RERA_AGENT'
        ? 'border-indigo-400 bg-indigo-50 text-indigo-950'
        : statusPalette[effectiveStatus] || 'border-navy-200 bg-white text-navy-900';

    return (
      <div className="flex flex-col items-center">
        {/* Node Card */}
        <div
          onClick={() => setSelectedUserId(node.id)}
          className={`w-48 sm:w-56 p-3.5 rounded-2xl border-2 shadow-sm cursor-pointer transition-all hover:scale-105 hover:shadow-gold-glow relative ${badgeColor} ${
            isRoot ? 'ring-2 ring-emerald-300/80 shadow-md' : ''
          }`}
        >
          {side && (
            <span
              className={`absolute -top-2.5 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider text-white ${
                side === 'left' ? 'bg-emerald-700' : 'bg-teal-700'
              }`}
            >
              {side}
            </span>
          )}

          <div className="flex items-center justify-between gap-1 mb-1.5">
            <span className="text-[10px] font-mono font-bold tracking-tight text-navy-700 truncate max-w-[110px]">
              {node.member_id}
            </span>
            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-white/80 text-emerald-900 border border-emerald-400/50">
              {effectiveStatus}
            </span>
          </div>

          <div className="font-serif text-sm font-bold truncate text-navy-950 mb-0.5">
            {node.name}
          </div>

          <div className="text-[11px] text-navy-600 flex items-center gap-1 mb-1">
            <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
            <span className="truncate">{node.phone || 'Corporate Office'}</span>
          </div>

          <div className="text-[10px] text-slate-600 truncate mb-2">
            {node.allocated_plot || node.plan_name || node.tier}
          </div>

          <div className="pt-2 border-t border-navy-100 flex items-center justify-between text-[10px] font-semibold text-navy-700">
            <div>
              <span className="text-navy-500">L:</span> {node.left_count ?? 0} | <span className="text-navy-500">R:</span> {node.right_count ?? 0}
            </div>
            <div className="text-emerald-700 font-bold">
              Total: {(node.left_count ?? 0) + (node.right_count ?? 0)}
            </div>
          </div>
        </div>

        {/* Tree connectors and children */}
        {(node.left || node.right) && (
          <div className="flex flex-col items-center w-full mt-3">
            {/* Vertical stem */}
            <div className="w-0.5 h-4 bg-navy-300" />
            
            {/* Horizontal branch bar */}
            <div className="w-3/4 h-0.5 bg-navy-300 relative">
              <div className="absolute left-0 top-0 w-0.5 h-4 bg-navy-300" />
              <div className="absolute right-0 top-0 w-0.5 h-4 bg-navy-300" />
            </div>

            {/* Left & Right Child Subtrees */}
            <div className="grid grid-cols-2 gap-4 sm:gap-8 pt-4 w-full">
              <div className="flex justify-center">
                {renderNode(node.left, 'left')}
              </div>
              <div className="flex justify-center">
                {renderNode(node.right, 'right')}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-navy-100">
        <div>
          <h1 className="font-serif text-2xl font-bold text-navy-950 flex items-center gap-2.5">
            <GitFork className="w-7 h-7 text-emerald-600" />
            <span>{language === 'ta' ? 'பரிந்துரை & முகவர் மரக் கட்டமைப்பு' : (language === 'hi' ? 'रेफरल और चैनल पार्टनर ट्री' : 'Sponsor & RERA Channel Hierarchy Tree')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            {language === 'ta'
              ? 'முகவர்கள், வாடிக்கையாளர் பரிந்துரை இணைப்புகள் மற்றும் நிலைகளைப் பார்க்கவும்.'
              : (language === 'hi' ? 'चैनल पार्टनर और ग्राहक संदर्भ ट्री (एकल-स्तरीय ब्रोकरेज अनुपालन)।' : 'Interactive parent-child sponsor & RERA partner tree with node status & plot inspection (single-level brokerage compliant).')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset} className="inline-flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'ta' ? 'மீட்டமை' : (language === 'hi' ? 'दृश्य रीसेट करें' : 'Reset View')}</span>
          </Button>
        </div>
      </div>

      {/* Control Bar: Search & Zoom */}
      <div className="p-4 bg-white rounded-2xl border border-navy-100 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search by phone or code */}
        <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-navy-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              placeholder={language === 'ta' ? 'உறுப்பினர் எண் அல்லது கைபேசி...' : (language === 'hi' ? 'सदस्य ID या फ़ोन खोजें...' : 'Search Member ID or Phone...')}
              className="w-full pl-9 pr-3 py-2 text-sm bg-navy-50/60 border border-navy-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-navy-900"
            />
          </div>
          <Button type="submit" variant="primary" size="sm">
            {language === 'ta' ? 'தேடு' : (language === 'hi' ? 'देखें' : 'Inspect')}
          </Button>
        </form>

        {/* Depth & Zoom Controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 text-xs text-navy-600">
            <span>{language === 'ta' ? 'ஆழம்:' : (language === 'hi' ? 'गहराई:' : 'Depth:')}</span>
            <select
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
              className="px-2 py-1 bg-navy-50 border border-navy-200 rounded-lg text-xs text-navy-900 font-semibold"
            >
              <option value={2}>2 Levels</option>
              <option value={3}>3 Levels</option>
              <option value={4}>4 Levels</option>
              <option value={5}>5 Levels</option>
            </select>
          </div>

          <div className="h-6 w-px bg-navy-200" />

          <div className="flex items-center gap-1 bg-navy-50 p-1 rounded-xl border border-navy-200">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.1))}
              className="p-1.5 rounded-lg hover:bg-white text-navy-700"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono font-bold text-navy-900">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.5, z + 0.1))}
              className="p-1.5 rounded-lg hover:bg-white text-navy-700"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Tree Canvas */}
      <div className="bg-white rounded-2xl border border-navy-100 shadow-sm p-8 min-h-[550px] overflow-auto flex justify-center items-start relative">
        {isLoading ? (
          <div className="py-24">
            <LoadingState message={language === 'ta' ? 'மரக் கட்டமைப்பு ஏற்றப்படுகிறது...' : (language === 'hi' ? 'वंशावली नेटवर्क ट्री लोड हो रहा है...' : 'Loading genealogy network tree...')} />
          </div>
        ) : error ? (
          <div className="py-16">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : treeData ? (
          <div
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out',
            }}
            className="w-full flex justify-center py-4"
          >
            {renderNode(treeData)}
          </div>
        ) : (
          <div className="text-center py-20 text-navy-500">
            {language === 'ta' ? 'உறுப்பினர் தரவுகள் இல்லை.' : (language === 'hi' ? 'पदानुक्रम में कोई सदस्य नहीं मिला।' : 'No members found in the hierarchy.')}
          </div>
        )}
      </div>

      {/* Member Detail Drawer / Modal */}
      <Modal
        isOpen={!!selectedUserId}
        onClose={() => setSelectedUserId(null)}
        title={language === 'ta' ? 'உறுப்பினர் விபரங்கள்' : (language === 'hi' ? 'सदस्य प्रोफ़ाइल और डाउनलाइन निरीक्षण' : 'Member Profile & Downline Inspection')}
      >
        {isMemberLoading || !memberDetail ? (
          <div className="py-12">
            <LoadingState message="Fetching member profile..." />
          </div>
        ) : (
          <div className="space-y-5 text-sm">
            {/* Header profile */}
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-navy-50 border border-navy-100">
              <div className="w-12 h-12 rounded-xl bg-white text-emerald-300 flex items-center justify-center font-serif font-bold text-lg border border-emerald-500/40">
                {memberDetail.user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-serif font-bold text-base text-navy-950 truncate">
                  {memberDetail.user.name}
                </div>
                <div className="text-xs text-navy-600 flex items-center gap-2 flex-wrap">
                  <span className="font-mono">{memberDetail.user.phone}</span>
                  <span>•</span>
                  <span>{memberDetail.user.email}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {memberDetail.membership?.profile_status || memberDetail.membership?.status || `Stage ${memberDetail.membership?.current_stage ?? 1}`}
                </span>
              </div>
            </div>

            {/* Profile & Plot Summary */}
            {memberDetail.membership ? (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-navy-100">
                  <span className="text-navy-500 block mb-0.5">Code / ID</span>
                  <span className="font-mono font-bold text-navy-900">{memberDetail.membership.number}</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-navy-100">
                  <span className="text-navy-500 block mb-0.5">Milestone Stage</span>
                  <span className="font-bold text-navy-900">{memberDetail.membership.tier}</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-navy-100">
                  <span className="text-navy-500 block mb-0.5">Verified Value / Paid</span>
                  <span className="font-bold text-navy-900">₹{(memberDetail.membership.joining_fee || 0).toLocaleString()}</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-navy-100">
                  <span className="text-navy-500 block mb-0.5">Booked Plot / Extent</span>
                  <span className="font-bold text-navy-900">
                    {memberDetail.membership.plan_name} ({memberDetail.membership.land_sqft || 0} sq.ft)
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 text-amber-800 text-xs border border-amber-200">
                No active membership plan registered for this user.
              </div>
            )}

            {/* Sponsor info */}
            {memberDetail.sponsor && (
              <div className="p-3.5 rounded-xl bg-navy-50/70 border border-navy-100 text-xs">
                <span className="text-navy-500 font-medium block mb-1">Direct Sponsor:</span>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-navy-900">{memberDetail.sponsor.name}</span>
                    <span className="text-navy-600 block text-[11px] font-mono">{memberDetail.sponsor.phone}</span>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold text-[10px]">
                    Placed: {memberDetail.sponsor.side}
                  </span>
                </div>
              </div>
            )}

            {/* Downline network counts */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block font-semibold">Left Branch</span>
                <span className="text-lg font-bold text-emerald-950">{memberDetail.counts.left_count}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block font-semibold">Right Branch</span>
                <span className="text-lg font-bold text-emerald-950">{memberDetail.counts.right_count}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block font-semibold">Total Downline</span>
                <span className="text-lg font-bold text-emerald-950">{memberDetail.counts.total_downline}</span>
              </div>
            </div>

            {/* Direct downlines list */}
            <div>
              <h4 className="font-serif font-bold text-xs text-navy-900 uppercase tracking-wider mb-2">
                Direct Referrals ({memberDetail.direct_downlines.length})
              </h4>
              {memberDetail.direct_downlines.length === 0 ? (
                <p className="text-xs text-navy-500 italic">No direct referrals yet.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {memberDetail.direct_downlines.map((dir: any) => (
                    <div
                      key={dir.id}
                      className="p-2.5 rounded-xl border border-navy-100 flex items-center justify-between hover:bg-emerald-50/40 transition-colors"
                    >
                      <div>
                        <span className="font-bold text-navy-900 block text-xs">{dir.name}</span>
                        <span className="text-[10px] text-navy-500 font-mono">{dir.phone} • {dir.member_id}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          dir.side === 'LEFT' ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {dir.side}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedRootId(dir.id);
                            setSelectedUserId(null);
                          }}
                          className="p-1 h-auto text-emerald-700 hover:text-emerald-900"
                          title="Focus tree on this member"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedRootId(memberDetail.user.id);
                  setSelectedUserId(null);
                }}
              >
                {language === 'ta' ? 'இவரை மையமாகக் கொண்டு பார்க்க' : (language === 'hi' ? 'ट्री को इस सदस्य पर केंद्रित करें' : 'Focus Tree on Member')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setSelectedUserId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

