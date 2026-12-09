export const REFERRAL_LEVEL_LIMIT = 7;
export const JOINING_FEE = 10_000;
export const FIRST_TWO_LEVEL_RATE = 750;
export const LATER_LEVEL_RATE = 500;
export const LAND_RESERVE_RATE = 0.35;

export interface ReferralCommissionLevel {
  level: number;
  memberCount: number;
  commissionPerMember: number;
  grossCommission: number;
  landReserve: number;
  cashPayout: number;
}

export interface ReferralCommissionProjection {
  levels: ReferralCommissionLevel[];
  totalMembers: number;
  totalJoiningAmount: number;
  grossCommission: number;
  landReserve: number;
  cashPayout: number;
}

export interface NetworkJoinLevelProjection {
  level: number;
  memberCount: number;
  grossCommission: number;
  landReserve: number;
  cashPayout: number;
}

export interface NetworkRecipientCohortProjection {
  level: number;
  label: string;
  memberCount: number;
  levelsRemaining: number;
  grossCommission: number;
  landReserve: number;
  cashPayout: number;
}

export interface FullNetworkCommissionProjection {
  joiningLevels: NetworkJoinLevelProjection[];
  recipientCohorts: NetworkRecipientCohortProjection[];
  totalMembers: number;
  totalJoiningAmount: number;
  grossCommission: number;
  landReserve: number;
  cashPayout: number;
}

/**
 * Illustrative seven-level plan calculation. The root is the joining member,
 * so the first referral level contains two people and the seventh contains 128.
 */
export const calculateReferralCommission = (
  referralLevels = REFERRAL_LEVEL_LIMIT
): ReferralCommissionProjection => {
  const requestedLevels = Number.isFinite(referralLevels)
    ? Math.floor(referralLevels)
    : REFERRAL_LEVEL_LIMIT;
  const levelCount = Math.max(
    0,
    Math.min(REFERRAL_LEVEL_LIMIT, requestedLevels)
  );

  const levels = Array.from({ length: levelCount }, (_, index) => {
    const level = index + 1;
    const memberCount = 2 ** level;
    const commissionPerMember = level <= 2 ? FIRST_TWO_LEVEL_RATE : LATER_LEVEL_RATE;
    const grossCommission = memberCount * commissionPerMember;
    const landReserve = level >= 3 ? grossCommission * LAND_RESERVE_RATE : 0;

    return {
      level,
      memberCount,
      commissionPerMember,
      grossCommission,
      landReserve,
      cashPayout: grossCommission - landReserve,
    };
  });

  const totalMembers = levels.reduce((sum, row) => sum + row.memberCount, 0);
  const grossCommission = levels.reduce((sum, row) => sum + row.grossCommission, 0);
  const landReserve = levels.reduce((sum, row) => sum + row.landReserve, 0);

  return {
    levels,
    totalMembers,
    totalJoiningAmount: totalMembers * JOINING_FEE,
    grossCommission,
    landReserve,
    cashPayout: grossCommission - landReserve,
  };
};

/**
 * Estimates the complete network's commissions for a full binary tree. The
 * root is included in member and joining-fee totals; commission is earned by
 * each recipient on their own first two levels at ₹750 and later levels at
 * ₹500. The 35% land reserve applies to each recipient's level 3 and beyond.
 */
export const calculateFullNetworkCommission = (
  referralLevels = REFERRAL_LEVEL_LIMIT
): FullNetworkCommissionProjection => {
  const requestedLevels = Number.isFinite(referralLevels)
    ? Math.floor(referralLevels)
    : REFERRAL_LEVEL_LIMIT;
  const levelCount = Math.max(0, Math.min(REFERRAL_LEVEL_LIMIT, requestedLevels));

  const recipientCohorts = Array.from({ length: levelCount + 1 }, (_, depth) => {
    const memberCount = 2 ** depth;
    const levelsRemaining = levelCount - depth;
    const individual = calculateReferralCommission(levelsRemaining);

    return {
      level: depth,
      label: depth === 0 ? 'Root member' : `Level ${depth} members`,
      memberCount,
      levelsRemaining,
      grossCommission: individual.grossCommission * memberCount,
      landReserve: individual.landReserve * memberCount,
      cashPayout: individual.cashPayout * memberCount,
    };
  });

  const joiningLevels = Array.from({ length: levelCount }, (_, index) => {
    const level = index + 1;
    const memberCount = 2 ** level;
    let grossCommission = 0;
    let landReserve = 0;

    for (let recipientDistance = 1; recipientDistance <= level; recipientDistance += 1) {
      const commission = memberCount * (recipientDistance <= 2 ? FIRST_TWO_LEVEL_RATE : LATER_LEVEL_RATE);
      grossCommission += commission;
      if (recipientDistance >= 3) landReserve += commission * LAND_RESERVE_RATE;
    }

    return {
      level,
      memberCount,
      grossCommission,
      landReserve,
      cashPayout: grossCommission - landReserve,
    };
  });

  const totalMembers = recipientCohorts.reduce((sum, cohort) => sum + cohort.memberCount, 0);
  const grossCommission = recipientCohorts.reduce((sum, cohort) => sum + cohort.grossCommission, 0);
  const landReserve = recipientCohorts.reduce((sum, cohort) => sum + cohort.landReserve, 0);

  return {
    joiningLevels,
    recipientCohorts,
    totalMembers,
    totalJoiningAmount: totalMembers * JOINING_FEE,
    grossCommission,
    landReserve,
    cashPayout: grossCommission - landReserve,
  };
};
