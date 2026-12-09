import { CrestMark } from '@/components/common/BrandLogos';
import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Building2, ShieldCheck, Award, TrendingUp } from 'lucide-react';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-ivory-100">
      {/* Luxury Left Brand Hero Banner */}
      <div className="md:w-1/2 bg-navy-gradient text-ivory-50 p-8 md:p-16 flex flex-col justify-between relative overflow-hidden border-r border-emerald-500/20">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#34d399_1px,transparent_1px)] [background-size:24px_24px]" />
        
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CrestMark size="xs" className="h-8 w-auto shrink-0 drop-shadow-md" />
            <div>
              <span className="block font-serif text-lg font-black tracking-tight text-ivory-50 leading-tight">
                SRI RAM CITY
              </span>
              <span className="block text-xs uppercase tracking-widest text-emerald-300 font-bold mt-0.5">
                Home Developers
              </span>
            </div>
          </Link>
        </div>

        <div className="relative z-10 my-12 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            <Award className="w-3.5 h-3.5" />
            <span>Trusted by 10,000+ Land Investors</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-ivory-50">
            Building Wealth Through <span className="text-gold-gradient">Prime Land Ventures</span>.
          </h1>

          <p className="text-sm text-ivory-300 max-w-md leading-relaxed">
            Access your investment portfolio, transparent commission statements, hierarchical network tree, and real-time plot bookings in one integrated ecosystem.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-navy-800">
            <div className="flex items-center gap-2.5 text-xs text-ivory-200">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Document checks</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-ivory-200">
              <TrendingUp className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Instant Ledger Tracking</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-ivory-400">
          © {new Date().getFullYear()} Sri Ram City. Enterprise Secure Authentication.
        </div>
      </div>

      {/* Right Form Container */}
      <div className="md:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

