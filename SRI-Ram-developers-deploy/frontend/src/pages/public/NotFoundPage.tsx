import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600">
          <Compass className="w-8 h-8" />
        </div>
        <div>
          <div className="text-6xl font-serif font-bold text-navy-950">404</div>
          <h2 className="text-xl font-serif font-bold text-navy-900 mt-2">
            Page Not Found
          </h2>
          <p className="text-sm text-navy-500 mt-2">
            The page or property record you are attempting to view does not exist or has been relocated.
          </p>
        </div>
        <Link to="/">
          <Button variant="gold" leftIcon={<Home className="w-4 h-4" />}>
            Return to Homepage
          </Button>
        </Link>
      </div>
    </div>
  );
};

