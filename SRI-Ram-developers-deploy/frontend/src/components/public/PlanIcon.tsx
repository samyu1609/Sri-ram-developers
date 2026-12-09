import React from 'react';
import { Bike, Building2, Car, Fish, Home, Leaf, Ship, Sun, Wind, Zap } from 'lucide-react';
import type { FuturePlan } from '@/data/publicContent';

const ICONS: Record<FuturePlan['icon'], React.ComponentType<{ className?: string }>> = {
  building: Building2, leaf: Leaf, sun: Sun, wind: Wind, zap: Zap, bike: Bike, car: Car, home: Home, ship: Ship, fish: Fish,
};

export const PlanIcon: React.FC<{ name: FuturePlan['icon']; className?: string }> = ({ name, className }) => {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
};
