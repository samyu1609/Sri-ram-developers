import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, GitFork } from 'lucide-react';
import { referralsApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';

type Node = {
  id: string;
  name?: string;
  full_name?: string;
  member_id?: string;
  node_type?: string;
  children?: Node[];
};

const TEXT = {
  en: { title: 'Network tree', all: 'Open all', none: 'Close all', members: 'members', loading: 'Loading tree…', error: 'The network tree could not be loaded.', empty: 'No members are placed under this account yet.', office: 'Company', leader: 'Leader', member: 'Member', toggle: 'Show or hide members' },
  ta: { title: 'வலையமைப்பு மரம்', all: 'அனைத்தையும் திற', none: 'அனைத்தையும் மூடு', members: 'உறுப்பினர்கள்', loading: 'மரம் ஏற்றப்படுகிறது…', error: 'வலையமைப்பு மரத்தை ஏற்ற முடியவில்லை.', empty: 'இந்தக் கணக்கின் கீழ் இன்னும் உறுப்பினர்கள் இல்லை.', office: 'நிறுவனம்', leader: 'தலைவர்', member: 'உறுப்பினர்', toggle: 'உறுப்பினர்களைக் காட்டு அல்லது மறை' },
  hi: { title: 'नेटवर्क ट्री', all: 'सभी खोलें', none: 'सभी बंद करें', members: 'सदस्य', loading: 'ट्री लोड हो रहा है…', error: 'नेटवर्क ट्री लोड नहीं हो सका।', empty: 'इस खाते के अंतर्गत अभी कोई सदस्य नहीं है।', office: 'कंपनी', leader: 'लीडर', member: 'सदस्य', toggle: 'सदस्य दिखाएँ या छिपाएँ' },
};

const isMember = (n: Node) => !['COMPANY', 'RERA_AGENT', 'LEADER'].includes(n.node_type || '');
const countMembers = (n: Node): number => (n.children || []).reduce((sum, c) => sum + (isMember(c) ? 1 : 0) + countMembers(c), 0);

const Branch: React.FC<{ node: Node; depth: number; openDepth: number }> = ({ node, depth, openDepth }) => {
  const { language } = useLanguage();
  const text = TEXT[language];
  const [open, setOpen] = useState(depth < openDepth);
  const kids = node.children || [];
  const kind = node.node_type === 'COMPANY' ? text.office : isMember(node) ? text.member : text.leader;
  const tone = node.node_type === 'COMPANY' ? 'border-emerald-900 bg-emerald-900 text-white' : isMember(node) ? 'border-emerald-200 bg-white text-emerald-950' : 'border-amber-300 bg-amber-50 text-amber-950';

  return (
    <li className="tree-branch">
      <button
        type="button"
        onClick={() => kids.length && setOpen((v) => !v)}
        aria-expanded={kids.length ? open : undefined}
        title={kids.length ? text.toggle : undefined}
        className={`flex w-full max-w-md items-center gap-2.5 rounded-xl border px-3 py-2 text-left shadow-sm ${tone} ${kids.length ? 'cursor-pointer hover:shadow-md' : 'cursor-default'}`}
      >
        {kids.length ? (open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />) : <span className="mx-1 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-xs font-extrabold">{node.name || node.full_name}</span>
          <span className="block text-[10px] font-semibold opacity-70">{kind}{node.member_id && isMember(node) ? ` · ID ${node.member_id}` : ''}</span>
        </span>
        {kids.length > 0 && <span className="shrink-0 rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-bold">{countMembers(node)} {text.members}</span>}
      </button>
      {open && kids.length > 0 && <ul className="tree-children">{kids.map((child) => <Branch key={child.id} node={child} depth={depth + 1} openDepth={openDepth} />)}</ul>}
    </li>
  );
};

/** Admin sees Company → Leaders → Members; a Leader sees their own members. */
export const NetworkTree: React.FC<{ scope: 'admin' | 'leader' }> = ({ scope }) => {
  const { language } = useLanguage();
  const text = TEXT[language];
  const [view, setView] = useState({ depth: scope === 'admin' ? 1 : 3, version: 0 });
  const query = useQuery({
    queryKey: ['networkTree', scope],
    queryFn: () => (scope === 'admin' ? referralsApi.getAdminTree({ depth: 4 }) : referralsApi.getTree({ depth: 4 })),
    retry: 0,
  });
  const root = query.data?.data as Node | undefined;
  const control = 'rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer';

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-emerald-950">
          <GitFork className="h-4 w-4" />{text.title}{root ? <span className="font-semibold text-slate-500">· {countMembers(root)} {text.members}</span> : null}
        </h2>
        <div className="flex gap-2">
          <button type="button" className={control} onClick={() => setView((v) => ({ depth: 9, version: v.version + 1 }))}>{text.all}</button>
          <button type="button" className={control} onClick={() => setView((v) => ({ depth: 1, version: v.version + 1 }))}>{text.none}</button>
        </div>
      </div>
      {query.isLoading ? <p className="text-sm text-slate-500">{text.loading}</p>
        : query.isError ? <p role="alert" className="text-sm text-amber-800">{text.error}</p>
        : !root?.children?.length ? <p className="text-sm text-slate-500">{text.empty}</p>
        : <ul key={view.version} className="tree-root"><Branch node={root} depth={0} openDepth={view.depth} /></ul>}
    </section>
  );
};
