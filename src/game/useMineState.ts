import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  ACHIEVEMENTS,
  BACKPACK_MAP,
  DAILY_REWARDS,
  EGGS,
  formatNum,
  getCost,
  getRebirthCost,
  getXpForLevel,
  LAYER_MAP,
  LEGACY_LAYER_MIGRATION,
  MINE_LAYERS,
  ORE_MAP,
  ORES,
  PET_MAP,
  PET_TEMPLATES,
  PICKAXE_MAP,
  REBIRTH_UPGRADES,
  TIER_MULT,
  UPGRADES,
} from './mineData';
import {
  AchievementDef,
  ActiveBoss,
  BackpackId,
  GameState,
  GraphicsQuality,
  LayerId,
  MineBlock,
  OreRarity,
  OwnedPet,
  PetTier,
  PickaxeId,
  TimedEvent,
  TradeOffer,
} from './types';

const STORAGE_KEY = 'dig_to_riches_save_v1';
export const GRID_SIZE = 6;

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayKey(): string {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createInitialState(): GameState {
  return {
    playerName: 'Шахтёр',
    level: 1,
    xp: 0,
    coins: 0,
    totalCoinsEarned: 0,
    crystals: 0,
    depthMeters: 0,
    blocksMined: 0,
    bossesDefeated: 0,
    chestsOpened: 0,
    secretRoomsFound: 0,
    currentLayer: 'stone_mine',
    unlockedLayers: ['stone_mine'],
    equippedPickaxe: 'wood',
    ownedPickaxes: ['wood'],
    equippedBackpack: 'starter_bag',
    ownedBackpacks: ['starter_bag'],
    upgrades: {},
    rebirths: 0,
    rebirthUpgrades: {},
    inventory: {},
    pets: [],
    equippedPetUids: [],
    claimedAchievements: [],
    loginStreak: 0,
    lastLoginDate: '',
    claimedDailyToday: false,
    graphicsQuality: 'high',
    soundEnabled: true,
    lastSavedAt: Date.now(),
  };
}

function migrateLayer(raw?: string): LayerId {
  if (!raw) return 'stone_mine';
  return LEGACY_LAYER_MIGRATION[raw] || 'stone_mine';
}

function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const base = createInitialState();

    const migratedUnlocked =
      Array.isArray(parsed.unlockedLayers) && parsed.unlockedLayers.length > 0
        ? Array.from(new Set(parsed.unlockedLayers.map((l) => migrateLayer(l))))
        : (['stone_mine'] as LayerId[]);

    const migratedCurrent = migrateLayer(parsed.currentLayer);
    if (!migratedUnlocked.includes(migratedCurrent)) {
      migratedUnlocked.push(migratedCurrent);
    }

    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    const lastDate = parsed.lastLoginDate || '';
    const isSameDay = lastDate === today;
    const isConsecutive = lastDate === yesterday;

    const validEquippedPickaxe =
      parsed.equippedPickaxe && PICKAXE_MAP[parsed.equippedPickaxe]
        ? parsed.equippedPickaxe
        : 'wood';
    const validOwnedPickaxes =
      Array.isArray(parsed.ownedPickaxes) && parsed.ownedPickaxes.length > 0
        ? parsed.ownedPickaxes.filter((id) => !!PICKAXE_MAP[id])
        : ['wood'];
    if (!validOwnedPickaxes.includes('wood')) validOwnedPickaxes.unshift('wood');

    const validEquippedBackpack =
      parsed.equippedBackpack && BACKPACK_MAP[parsed.equippedBackpack]
        ? parsed.equippedBackpack
        : 'starter_bag';
    const validOwnedBackpacks =
      Array.isArray(parsed.ownedBackpacks) && parsed.ownedBackpacks.length > 0
        ? parsed.ownedBackpacks.filter((id) => !!BACKPACK_MAP[id])
        : ['starter_bag'];
    if (!validOwnedBackpacks.includes('starter_bag')) {
      validOwnedBackpacks.unshift('starter_bag');
    }

    return {
      ...base,
      ...parsed,
      currentLayer: migratedCurrent,
      unlockedLayers: migratedUnlocked,
      equippedPickaxe: validEquippedPickaxe,
      ownedPickaxes: validOwnedPickaxes,
      equippedBackpack: validEquippedBackpack,
      ownedBackpacks: validOwnedBackpacks,
      pets: Array.isArray(parsed.pets) ? parsed.pets : [],
      equippedPetUids: Array.isArray(parsed.equippedPetUids) ? parsed.equippedPetUids : [],
      inventory: parsed.inventory || {},
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      claimedDailyToday: isSameDay ? !!parsed.claimedDailyToday : false,
      loginStreak: isSameDay || isConsecutive ? parsed.loginStreak || 0 : 0,
      lastLoginDate: lastDate,
      graphicsQuality: parsed.graphicsQuality || 'high',
      level: Math.max(1, parsed.level || 1),
      xp: Math.max(0, parsed.xp || 0),
    };
  } catch {
    return createInitialState();
  }
}

export function getPetStats(pet: OwnedPet) {
  const tpl = PET_MAP[pet.templateId];
  if (!tpl) return { profit: 1, luck: 0, speed: 0 };
  const tierM = TIER_MULT[pet.tier];
  const lvlM = 1 + (pet.level - 1) * 0.25;
  return {
    profit: Number((tpl.profitMult * tierM * lvlM).toFixed(2)),
    luck: Number((tpl.luckBonus * tierM * (1 + (pet.level - 1) * 0.1)).toFixed(2)),
    speed: Number((tpl.speedBonus * tierM * (1 + (pet.level - 1) * 0.1)).toFixed(2)),
  };
}

function rollBlockForLayer(
  layerId: LayerId,
  luckMult: number,
  row: number,
  col: number,
  depthStep: number,
  forceVault = false,
): MineBlock {
  const layer = LAYER_MAP[layerId] || MINE_LAYERS[0];
  const layerIdx = layer.index;

  // Chance for embedded treasure chest
  if (!forceVault && Math.random() < 0.04) {
    const chestHp = Math.max(6, Math.floor(layer.baseBlockHp * (1.35 + depthStep * 0.2)));
    return {
      uid: `blk_${row}_${col}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      row,
      col,
      depthStep,
      oreId: 'gold',
      hp: chestHp,
      maxHp: chestHp,
      isChest: true,
    };
  }

  const eligible = ORES.filter(
    (o) =>
      o.id === layer.signatureOreId ||
      o.id === layer.secondaryOreId ||
      (layerIdx >= o.minLayerIdx && layerIdx <= o.maxLayerIdx),
  );
  const depthLuckBonus = 1 + depthStep * 0.22;
  const effectiveLuck = luckMult * depthLuckBonus;

  const weights = eligible.map((o) => {
    const baseW = o.rarity === 'Common' ? o.weight : o.weight * effectiveLuck;
    if (forceVault && (o.rarity === 'Common' || o.rarity === 'Uncommon')) return 0.08;
    if (o.id === layer.signatureOreId) return Math.max(baseW * 3.0, 42);
    if (o.id === layer.secondaryOreId) return Math.max(baseW * 1.8, 22);
    return baseW;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  let picked = eligible[0] || ORES[0];
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      picked = eligible[i];
      break;
    }
  }

  const rarityHpFactor: Record<OreRarity, number> = {
    Common: 1,
    Uncommon: 1.35,
    Rare: 1.8,
    Epic: 2.5,
    Legendary: 3.4,
    Mythical: 4.8,
    Secret: 6.5,
  };

  // Rare high-HP Rich Vein blocks with bonus treasure & 2.5x ore
  const isRichVein = !forceVault && Math.random() < 0.06;
  const hp = Math.max(
    4,
    Math.floor(
      layer.baseBlockHp *
        rarityHpFactor[picked.rarity] *
        (1 + depthStep * 0.35) *
        (isRichVein ? 2.4 : 1),
    ),
  );

  return {
    uid: `blk_${row}_${col}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    row,
    col,
    depthStep,
    oreId: picked.id,
    hp,
    maxHp: hp,
    isRichVein,
    isSecretVault: forceVault,
  };
}

function generateGrid(layerId: LayerId, luckMult: number, forceVault = false): MineBlock[] {
  const arr: MineBlock[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      arr.push(rollBlockForLayer(layerId, luckMult, r, c, 0, forceVault));
    }
  }
  return arr;
}

function generateTrades(layerId: LayerId): TradeOffer[] {
  const idx = LAYER_MAP[layerId]?.index ?? 0;
  const traders = ['Рудокоп Борис', 'Гном Гримли', 'Мастер Алмазов'];
  const specs: {
    wantRarity: OreRarity;
    wantCount: number;
    wantCoins: number;
    offerRarity: OreRarity;
    offerTier: PetTier;
    bonusCrystals: number;
  }[] = [
    {
      wantRarity: 'Common',
      wantCount: 2,
      wantCoins: 200 * Math.pow(3, Math.max(0, idx)),
      offerRarity: 'Rare',
      offerTier: 'Normal',
      bonusCrystals: 2,
    },
    {
      wantRarity: 'Uncommon',
      wantCount: 2,
      wantCoins: 1400 * Math.pow(3.5, Math.max(0, idx)),
      offerRarity: 'Epic',
      offerTier: 'Golden',
      bonusCrystals: 4,
    },
    {
      wantRarity: 'Rare',
      wantCount: 2,
      wantCoins: 9000 * Math.pow(4, Math.max(0, idx)),
      offerRarity: 'Legendary',
      offerTier: 'Normal',
      bonusCrystals: 8,
    },
  ];

  return specs.map((s, i) => {
    const pool = PET_TEMPLATES.filter((p) => p.rarity === s.offerRarity);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || PET_TEMPLATES[0];
    return {
      id: `tr_${Date.now()}_${i}`,
      traderName: traders[i],
      wantRarity: s.wantRarity,
      wantCount: s.wantCount,
      wantCoins: Math.floor(s.wantCoins),
      offerTemplateId: chosen.id,
      offerTier: s.offerTier,
      bonusCrystals: s.bonusCrystals,
    };
  });
}

export function getAchievementProgress(ach: AchievementDef, state: GameState): number {
  switch (ach.metric) {
    case 'blocksMined':
      return state.blocksMined;
    case 'totalCoinsEarned':
      return state.totalCoinsEarned;
    case 'depthMeters':
      return state.depthMeters;
    case 'bossesDefeated':
      return state.bossesDefeated;
    case 'chestsOpened':
      return state.chestsOpened;
    case 'petsOwned':
      return state.pets.length;
    case 'pickaxesOwned':
      return state.ownedPickaxes.length;
    case 'rebirths':
      return state.rebirths;
    case 'level':
      return state.level;
    default:
      return 0;
  }
}

export function useMineState() {
  const [state, setState] = useState<GameState>(() => loadState());
  const [blocks, setBlocks] = useState<MineBlock[]>(() =>
    generateGrid(loadState().currentLayer, 1),
  );
  const [targetBlockUid, setTargetBlockUid] = useState<string | null>(null);
  const [activeBoss, setActiveBoss] = useState<ActiveBoss | null>(null);
  const [timedEvent, setTimedEvent] = useState<TimedEvent | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    tone?: 'gold' | 'teal' | 'rose';
  } | null>(null);
  const [tradeOffers, setTradeOffers] = useState<TradeOffer[]>(() =>
    generateTrades(loadState().currentLayer),
  );
  const [comboCount, setComboCount] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastSwingAtRef = useRef(0);
  const lastFullWarnRef = useRef(0);
  const comboExpiresAtRef = useRef(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (comboExpiresAtRef.current > 0 && Date.now() > comboExpiresAtRef.current) {
        comboExpiresAtRef.current = 0;
        setComboCount(0);
      }
    }, 300);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    soundEngine.enabled = state.soundEnabled;
  }, [state.soundEnabled]);

  const showToast = useCallback(
    (text: string, tone: 'gold' | 'teal' | 'rose' = 'gold') => {
      setToast({ id: Date.now() + Math.random(), text, tone });
    },
    [],
  );

  // Auto-save every 2.5s
  useEffect(() => {
    const id = window.setInterval(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...stateRef.current, lastSavedAt: Date.now() }),
        );
      } catch {
        // ignore
      }
    }, 2500);
    const onUnload = () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...stateRef.current, lastSavedAt: Date.now() }),
        );
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(id);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const stats = useMemo(() => {
    const layer = LAYER_MAP[state.currentLayer] || MINE_LAYERS[0];
    const pickaxe = PICKAXE_MAP[state.equippedPickaxe] || PICKAXE_MAP['wood'];

    const dmgLvl = state.upgrades['damage'] || 0;
    const spdLvl = state.upgrades['speed'] || 0;
    const bagLvl = state.upgrades['backpack'] || 0;
    const luckLvl = state.upgrades['luck'] || 0;
    const rewLvl = state.upgrades['reward'] || 0;
    const autoLvl = state.upgrades['auto'] || 0;

    const rbProfitLvl = state.rebirthUpgrades['rb_profit'] || 0;
    const rbDmgLvl = state.rebirthUpgrades['rb_damage'] || 0;
    const rbLuckLvl = state.rebirthUpgrades['rb_luck'] || 0;
    const rbBagLvl = state.rebirthUpgrades['rb_bag'] || 0;
    const rbAutoLvl = state.rebirthUpgrades['rb_auto'] || 0;

    let petProfit = 1;
    let petLuck = 0;
    let petSpeed = 0;
    const equippedPets: OwnedPet[] = [];
    for (const uid of state.equippedPetUids) {
      const p = state.pets.find((x) => x.uid === uid);
      if (p) {
        equippedPets.push(p);
        const ps = getPetStats(p);
        petProfit += ps.profit - 1;
        petLuck += ps.luck;
        petSpeed += ps.speed;
      }
    }

    const evActive = timedEvent && timedEvent.endsAt > Date.now() ? timedEvent : null;
    const levelBonus = 1 + (state.level - 1) * 0.05;
    const worldValueMult = 1 + layer.index * 0.25;
    const comboMult = 1 + Math.min(50, comboCount) * 0.02;

    const rebirthProfitMult = 1 + state.rebirths * 0.75 + rbProfitLvl * 0.5;
    const profitMult =
      (1 + rewLvl * 0.22) *
      petProfit *
      rebirthProfitMult *
      levelBonus *
      worldValueMult *
      comboMult *
      (evActive ? evActive.coinMult : 1);

    const damage = Math.max(
      1,
      Math.floor(pickaxe.damage * (1 + dmgLvl * 0.25) * (1 + rbDmgLvl * 0.4) * levelBonus),
    );

    const swingSpeed =
      pickaxe.speed *
      (1 + spdLvl * 0.15 + petSpeed) *
      (1 + Math.min(35, comboCount) * 0.01) *
      (evActive ? evActive.speedMult : 1);

    const pickaxeLuckMult =
      pickaxe.abilityType === 'luck_boost' || pickaxe.abilityType === 'crystal_luck'
        ? pickaxe.abilityPower
        : pickaxe.abilityType === 'divine_all'
          ? 2.2
          : 1;

    const luckMult =
      (1 + luckLvl * 0.18 + rbLuckLvl * 0.35 + petLuck) *
      pickaxeLuckMult *
      (evActive ? evActive.luckMult : 1);

    const backpackDef = BACKPACK_MAP[state.equippedBackpack] || BACKPACK_MAP['starter_bag'];
    const backpackCapacity = backpackDef.capacity + bagLvl * 18 + rbBagLvl * 45;
    const backpackUsed = Object.values(state.inventory).reduce((a, b) => a + b, 0);
    const backpackOreValue = Object.entries(state.inventory).reduce((sum, [oreId, count]) => {
      if (count <= 0) return sum;
      const ore = ORE_MAP[oreId];
      return ore ? sum + Math.floor(ore.value * count * profitMult) : sum;
    }, 0);
    const autoHitsPerSec = autoLvl * 0.65 * (1 + rbAutoLvl * 0.45);

    const rebirthCost = getRebirthCost(state.rebirths);
    const canRebirth = state.coins >= rebirthCost;
    const rebirthCrystals = canRebirth
      ? Math.max(6, Math.floor(Math.pow(state.coins / 1000, 0.4)) + state.rebirths * 3)
      : 0;

    const xpNeeded = getXpForLevel(state.level);

    const readyAchievementsCount = ACHIEVEMENTS.filter(
      (a) =>
        !state.claimedAchievements.includes(a.id) &&
        getAchievementProgress(a, state) >= a.target,
    ).length;

    return {
      layer,
      pickaxe,
      damage,
      swingSpeed,
      luckMult,
      profitMult,
      worldValueMult,
      comboCount,
      comboMult,
      backpackCapacity,
      backpackUsed,
      backpackOreValue,
      isBackpackFull: backpackUsed >= backpackCapacity,
      autoHitsPerSec,
      equippedPets,
      rebirthCost,
      canRebirth,
      rebirthCrystals,
      xpNeeded,
      readyAchievementsCount,
    };
  }, [state, timedEvent, comboCount]);

  const statsRef = useRef(stats);
  statsRef.current = stats;

  // Periodic Random Events & Random Secret Ore / Chest spawns
  useEffect(() => {
    const evTimer = window.setInterval(() => {
      setTimedEvent((curr) => {
        if (curr && curr.endsAt > Date.now()) return curr;
        const pool: Omit<TimedEvent, 'endsAt'>[] = [
          {
            id: 'gold_rush',
            name: 'Золотая лихорадка',
            description: 'Прибыль x3 и скорость добычи x1.6!',
            coinMult: 3,
            speedMult: 1.6,
            luckMult: 1.3,
          },
          {
            id: 'meteor_shower',
            name: 'Метеоритный дождь',
            description: 'Шанс редких руд x2.5 и падающие метеориты!',
            coinMult: 1.5,
            speedMult: 1.25,
            luckMult: 2.5,
          },
          {
            id: 'crystal_storm',
            name: 'Кристальная буря',
            description: 'Шанс кристаллов и редких руд x3!',
            coinMult: 2,
            speedMult: 1.4,
            luckMult: 3,
          },
          {
            id: 'secret_vein',
            name: 'Тайная жила',
            description: 'Повышенный шанс секретных руд и сундуков!',
            coinMult: 2.2,
            speedMult: 1.35,
            luckMult: 3.5,
          },
          {
            id: 'cave_blessing',
            name: 'Благословение недр',
            description: 'Скорость копания x2 и прибыль x2!',
            coinMult: 2,
            speedMult: 2.0,
            luckMult: 1.8,
          },
        ];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        showToast(`Событие: ${pick.name}!`, 'teal');

        // Also spawn a surprise treasure chest or secret block in the shaft
        setBlocks((prev) => {
          if (prev.length === 0) return prev;
          const idx = Math.floor(Math.random() * prev.length);
          const next = [...prev];
          const target = next[idx];
          if (pick.id === 'secret_vein') {
            next[idx] = rollBlockForLayer(
              stateRef.current.currentLayer,
              statsRef.current.luckMult * 4,
              target.row,
              target.col,
              target.depthStep,
              true,
            );
          } else {
            const hp = Math.max(8, Math.floor(statsRef.current.layer.baseBlockHp * 1.4));
            next[idx] = { ...target, isChest: true, oreId: 'gold', hp, maxHp: hp };
          }
          return next;
        });

        return { ...pick, endsAt: Date.now() + 30000 };
      });
    }, 52000);

    const cleanTimer = window.setInterval(() => {
      setTimedEvent((curr) => (curr && curr.endsAt <= Date.now() ? null : curr));
    }, 1000);

    return () => {
      clearInterval(evTimer);
      clearInterval(cleanTimer);
    };
  }, [showToast]);

  // Helper to apply damage to a set of block uids
  const hitBlocksInternal = useCallback(
    (
      primaryUid: string,
      isAuto = false,
    ): { label: string; color: string; coinsGained: number } | null => {
      const s = statsRef.current;

      // CRITICAL REQUIREMENT: Stop mining completely when backpack is full
      if (s.backpackUsed >= s.backpackCapacity) {
        if (!isAuto) {
          const now = performance.now();
          if (now - lastFullWarnRef.current > 1200) {
            lastFullWarnRef.current = now;
            soundEngine.playHit(false);
            showToast('Рюкзак заполнен! Продайте руду или улучшите рюкзак.', 'rose');
          }
          return { label: 'Рюкзак полон!', color: '#fb7185', coinsGained: 0 };
        }
        return null;
      }

      const now = performance.now();
      const cooldownMs = Math.max(95, 1000 / s.swingSpeed);
      if (!isAuto && now - lastSwingAtRef.current < cooldownMs * 0.72) {
        return null;
      }
      if (!isAuto) {
        lastSwingAtRef.current = now;
        comboExpiresAtRef.current = Date.now() + 3200;
        setComboCount((c) => Math.min(50, c + 1));
      }

      let hitResultLabel = '';
      let hitColor = '#ffffff';
      let brokeAny = false;
      let brokeRare = false;
      let earnedCoins = 0;
      let earnedCrystals = 0;
      let earnedXp = 0;
      let minedCount = 0;
      const gainedOres: Record<string, number> = {};
      let chestsHit = 0;
      let foundSecretRoom = false;

      setBlocks((prevBlocks) => {
        const target = prevBlocks.find((b) => b.uid === primaryUid);
        if (!target) return prevBlocks;

        const ability = s.pickaxe.abilityType;
        const power = s.pickaxe.abilityPower;

        const isLaserCrit =
          (ability === 'laser_hard' || ability === 'divine_all') && Math.random() < 0.28;
        const fireMult = ability === 'fire_burn' ? 1 + power : 1;
        const isExplosive = ability === 'explosive' || ability === 'divine_all';

        const affectedUids = new Set<string>([primaryUid]);
        if (isExplosive) {
          for (const b of prevBlocks) {
            if (
              Math.abs(b.row - target.row) <= 1 &&
              Math.abs(b.col - target.col) <= 1
            ) {
              affectedUids.add(b.uid);
            }
          }
        }

        const nextBlocks: MineBlock[] = [];
        let freeSpace = Math.max(0, s.backpackCapacity - s.backpackUsed);

        for (const blk of prevBlocks) {
          if (!affectedUids.has(blk.uid)) {
            nextBlocks.push(blk);
            continue;
          }

          const oreDef = ORE_MAP[blk.oreId];
          const isHardBlock =
            blk.isRichVein ||
            blk.isSecretVault ||
            (oreDef &&
              (oreDef.rarity === 'Epic' ||
                oreDef.rarity === 'Legendary' ||
                oreDef.rarity === 'Mythical' ||
                oreDef.rarity === 'Secret'));

          const laserHardMult =
            ability === 'laser_hard' && isHardBlock ? 1 + power : 1;

          const baseHit = s.damage * fireMult * laserHardMult * (isLaserCrit ? 2.8 : 1);
          const aoeFactor =
            blk.uid === primaryUid
              ? 1
              : ability === 'explosive'
                ? Math.max(0.5, power)
                : 0.75;
          const dealt = Math.max(1, Math.floor(baseHit * aoeFactor));

          const instantBreak =
            ability === 'instant_break' &&
            !blk.isChest &&
            !blk.isRichVein &&
            Math.random() < power;
          const newHp = instantBreak ? 0 : blk.hp - dealt;

          if (blk.uid === primaryUid) {
            if (isLaserCrit) {
              hitResultLabel = `ЛАЗЕР! -${formatNum(dealt)}`;
              hitColor = '#22d3ee';
            } else if (ability === 'fire_burn') {
              hitResultLabel = `ОГОНЬ -${formatNum(dealt)}`;
              hitColor = '#fb923c';
            } else if (isExplosive && affectedUids.size > 1) {
              hitResultLabel = `ВЗРЫВ -${formatNum(dealt)}`;
              hitColor = '#facc15';
            } else {
              hitResultLabel = `-${formatNum(dealt)}`;
              hitColor = '#f8fafc';
            }
          }

          if (newHp <= 0) {
            brokeAny = true;
            minedCount += 1;
            earnedXp += 6 + s.layer.index * 5 + (blk.isRichVein ? 14 : 0);

            if (blk.isChest) {
              chestsHit += 1;
              const chestCoins = Math.floor(
                (s.layer.baseBlockHp * 10 + 140) * s.profitMult,
              );
              earnedCoins += chestCoins;
              earnedCrystals += 2;
              earnedXp += 22;
              brokeRare = true;
              if (blk.uid === primaryUid) {
                hitResultLabel = `СУНДУК! +${formatNum(chestCoins)}`;
                hitColor = '#facc15';
              }
            } else if (oreDef) {
              const isHighRarity =
                oreDef.rarity === 'Epic' ||
                oreDef.rarity === 'Legendary' ||
                oreDef.rarity === 'Mythical' ||
                oreDef.rarity === 'Secret';
              if (isHighRarity || blk.isRichVein) brokeRare = true;

              let qty = blk.isRichVein ? 3 : 1;
              if (ability === 'double_ore' && Math.random() < power) qty += 1;
              if (ability === 'divine_all') qty *= power >= 1.5 ? 3 : 2;

              const canAdd = Math.min(qty, freeSpace);
              if (canAdd > 0) {
                gainedOres[oreDef.id] = (gainedOres[oreDef.id] || 0) + canAdd;
                freeSpace -= canAdd;
              }

              const goldMult = ability === 'gold_bonus' ? power : ability === 'fire_burn' ? 1.2 : 1;
              const richCoins = blk.isRichVein ? 2.5 : 1;
              const directCoin = Math.max(
                1,
                Math.floor(oreDef.value * 0.25 * s.profitMult * goldMult * richCoins),
              );
              earnedCoins += directCoin;

              const crystalBoost =
                ability === 'crystal_luck'
                  ? power
                  : ability === 'divine_all'
                    ? 2.4
                    : 1;
              const cChance = oreDef.crystalChance * crystalBoost + (blk.isRichVein ? 0.25 : 0);
              if (Math.random() < cChance) {
                earnedCrystals += 1;
              }

              if (blk.uid === primaryUid) {
                hitResultLabel =
                  canAdd > 0
                    ? `+${canAdd} ${oreDef.name} · +${formatNum(directCoin)} м.${blk.isRichVein ? ' ★' : ''}`
                    : `+${formatNum(directCoin)} м. (Рюкзак полон)`;
                hitColor = canAdd > 0 ? oreDef.color : '#fb7185';
              }
            }

            // Rare chance to discover a Secret Room vault!
            if (Math.random() < 0.009) {
              foundSecretRoom = true;
            }

            const nextStep = (blk.depthStep + 1) % 4;
            nextBlocks.push(
              rollBlockForLayer(s.layer.id, s.luckMult, blk.row, blk.col, nextStep, false),
            );
          } else {
            nextBlocks.push({ ...blk, hp: newHp });
          }
        }

        // If secret room triggered, upgrade 6 blocks into Secret Vaults!
        if (foundSecretRoom) {
          for (let i = 0; i < 6 && i < nextBlocks.length; i++) {
            nextBlocks[i] = rollBlockForLayer(
              s.layer.id,
              s.luckMult * 3.2,
              nextBlocks[i].row,
              nextBlocks[i].col,
              nextBlocks[i].depthStep,
              true,
            );
          }
        }

        return nextBlocks;
      });

      if (brokeAny) {
        soundEngine.playBreak(brokeRare);
      } else {
        soundEngine.playHit(s.pickaxe.abilityType === 'crystal_luck');
      }

      if (foundSecretRoom) {
        showToast('Найдена Секретная Жила! В шахте появились тайные блоки!', 'teal');
      }

      if (minedCount > 0 || earnedCoins > 0 || earnedCrystals > 0 || earnedXp > 0) {
        let leveledUpTo = 0;
        setState((prev) => {
          const nextInv = { ...prev.inventory };
          for (const [k, v] of Object.entries(gainedOres)) {
            nextInv[k] = (nextInv[k] || 0) + v;
          }

          let nextXp = prev.xp + earnedXp;
          let nextLevel = prev.level;
          let levelCrystals = 0;
          while (nextXp >= getXpForLevel(nextLevel)) {
            nextXp -= getXpForLevel(nextLevel);
            nextLevel += 1;
            levelCrystals += 1;
            leveledUpTo = nextLevel;
          }

          return {
            ...prev,
            level: nextLevel,
            xp: nextXp,
            coins: prev.coins + earnedCoins,
            totalCoinsEarned: prev.totalCoinsEarned + earnedCoins,
            crystals: prev.crystals + earnedCrystals + levelCrystals,
            blocksMined: prev.blocksMined + minedCount,
            depthMeters: prev.depthMeters + minedCount * 2,
            chestsOpened: prev.chestsOpened + chestsHit,
            secretRoomsFound: prev.secretRoomsFound + (foundSecretRoom ? 1 : 0),
            inventory: nextInv,
          };
        });
        if (leveledUpTo > 0) {
          showToast(`Новый уровень шахтёра: ${leveledUpTo}! (+1 крист. и +5% к силе)`, 'teal');
        }
      }

      return hitResultLabel
        ? { label: hitResultLabel, color: hitColor, coinsGained: earnedCoins }
        : null;
    },
    [showToast],
  );

  // Auto-Mining Loop (stops when backpack is full)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const s = statsRef.current;
      if (s.autoHitsPerSec <= 0 || s.isBackpackFull) return;
      const blk = blocks.find((b) => b.uid === targetBlockUid) || blocks[0];
      if (!blk) return;
      const ticksPerSec = 4;
      const prob = s.autoHitsPerSec / ticksPerSec;
      const guaranteed = Math.floor(prob);
      const extra = Math.random() < prob - guaranteed ? 1 : 0;
      const hits = guaranteed + extra;
      for (let i = 0; i < hits; i++) {
        hitBlocksInternal(blk.uid, true);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [blocks, targetBlockUid, hitBlocksInternal]);

  const hitBoss = useCallback((): { label: string; color: string; coinsGained: number } | null => {
    if (!activeBoss) return null;
    const s = statsRef.current;
    const now = performance.now();
    if (now - lastSwingAtRef.current < Math.max(95, 1000 / s.swingSpeed) * 0.72) {
      return null;
    }
    lastSwingAtRef.current = now;
    comboExpiresAtRef.current = Date.now() + 3200;
    setComboCount((c) => Math.min(50, c + 1));

    const ability = s.pickaxe.abilityType;
    const power = s.pickaxe.abilityPower;
    const bonusMult =
      ability === 'fire_burn' || ability === 'laser_hard' ? 1 + power : 1;
    const dmg = Math.floor(s.damage * bonusMult);
    const nextHp = activeBoss.hp - dmg;

    if (nextHp <= 0) {
      const coinsGain = Math.floor(activeBoss.rewardCoins * s.profitMult);
      const crystalsGain = activeBoss.rewardCrystals;
      soundEngine.playBossDefeat();
      showToast(
        `Босс ${activeBoss.name} повержен! +${formatNum(coinsGain)} монет и +${crystalsGain} крист.!`,
        'gold',
      );
      setActiveBoss(null);
      setState((prev) => ({
        ...prev,
        coins: prev.coins + coinsGain,
        totalCoinsEarned: prev.totalCoinsEarned + coinsGain,
        crystals: prev.crystals + crystalsGain,
        bossesDefeated: prev.bossesDefeated + 1,
        xp: prev.xp + 60,
      }));
      return { label: `БОСС! +${formatNum(coinsGain)} м.`, color: '#facc15', coinsGained: coinsGain };
    } else {
      soundEngine.playHit(true);
      setActiveBoss((curr) => (curr ? { ...curr, hp: nextHp } : null));
      return { label: `-${formatNum(dmg)}`, color: '#fb7185', coinsGained: 0 };
    }
  }, [activeBoss, showToast]);

  const summonBoss = useCallback(() => {
    const layer = LAYER_MAP[stateRef.current.currentLayer] || MINE_LAYERS[0];
    setActiveBoss({
      name: layer.bossName,
      layerId: layer.id,
      hp: layer.bossHp,
      maxHp: layer.bossHp,
      rewardCoins: layer.bossRewardCoins,
      rewardCrystals: layer.bossRewardCrystals,
    });
    showToast(`Призван босс мира: ${layer.bossName}!`, 'rose');
  }, [showToast]);

  const spawnSecretRoom = useCallback(() => {
    const curr = stateRef.current;
    if (curr.crystals < 3) {
      showToast('Для открытия Секретной комнаты нужно 3 кристалла!', 'rose');
      return;
    }
    setState((prev) => ({
      ...prev,
      crystals: prev.crystals - 3,
      secretRoomsFound: prev.secretRoomsFound + 1,
    }));
    setBlocks(generateGrid(curr.currentLayer, statsRef.current.luckMult * 3.5, true));
    soundEngine.playBreak(true);
    showToast('Секретная комната открыта! Шахта заполнена тайной рудой!', 'teal');
  }, [showToast]);

  const sellAllOres = useCallback(() => {
    const s = statsRef.current;
    const inv = stateRef.current.inventory;
    let totalGain = 0;
    let totalItems = 0;
    for (const [oreId, count] of Object.entries(inv)) {
      if (count <= 0) continue;
      const ore = ORE_MAP[oreId];
      if (!ore) continue;
      totalGain += Math.floor(ore.value * count * s.profitMult);
      totalItems += count;
    }
    if (totalItems === 0) {
      showToast('Рюкзак пуст — сначала добудьте руду!', 'rose');
      return;
    }
    soundEngine.playSell();
    showToast(`Продано ${totalItems} руд за ${formatNum(totalGain)} монет!`, 'gold');
    setState((prev) => ({
      ...prev,
      coins: prev.coins + totalGain,
      totalCoinsEarned: prev.totalCoinsEarned + totalGain,
      inventory: {},
    }));
  }, [showToast]);

  const buyOrEquipPickaxe = useCallback(
    (id: PickaxeId) => {
      const def = PICKAXE_MAP[id];
      if (!def) return;
      setState((prev) => {
        if (prev.ownedPickaxes.includes(id)) {
          soundEngine.playHit(true);
          return { ...prev, equippedPickaxe: id };
        }
        if (prev.coins < def.costCoins || prev.crystals < def.costCrystals) {
          showToast('Недостаточно монет или кристаллов для этой кирки!', 'rose');
          return prev;
        }
        soundEngine.playSell();
        showToast(`Куплена и надета: ${def.name}!`, 'gold');
        return {
          ...prev,
          coins: prev.coins - def.costCoins,
          crystals: prev.crystals - def.costCrystals,
          ownedPickaxes: [...prev.ownedPickaxes, id],
          equippedPickaxe: id,
        };
      });
    },
    [showToast],
  );

  const buyOrEquipBackpack = useCallback(
    (id: BackpackId) => {
      const def = BACKPACK_MAP[id];
      if (!def) return;
      setState((prev) => {
        if (prev.ownedBackpacks.includes(id)) {
          soundEngine.playHit(true);
          return { ...prev, equippedBackpack: id };
        }
        if (prev.coins < def.costCoins || prev.crystals < def.costCrystals) {
          showToast('Недостаточно монет или кристаллов для этого рюкзака!', 'rose');
          return prev;
        }
        soundEngine.playSell();
        showToast(`Куплен и надет: ${def.name} (${def.capacity} мест)!`, 'gold');
        return {
          ...prev,
          coins: prev.coins - def.costCoins,
          crystals: prev.crystals - def.costCrystals,
          ownedBackpacks: [...prev.ownedBackpacks, id],
          equippedBackpack: id,
        };
      });
    },
    [showToast],
  );

  const buyUpgrade = useCallback((id: string) => {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return;
    setState((prev) => {
      const lvl = prev.upgrades[id] || 0;
      if (lvl >= def.maxLevel) return prev;
      const cost = getCost(def.baseCost, def.costGrowth, lvl);
      if (prev.coins < cost) return prev;
      soundEngine.playSell();
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: { ...prev.upgrades, [id]: lvl + 1 },
      };
    });
  }, []);

  const selectOrUnlockLayer = useCallback(
    (layerId: LayerId) => {
      const layer = LAYER_MAP[layerId];
      if (!layer) return;
      setState((prev) => {
        if (prev.unlockedLayers.includes(layerId)) {
          setActiveBoss(null);
          setBlocks(generateGrid(layerId, statsRef.current.luckMult));
          setTargetBlockUid(null);
          return {
            ...prev,
            currentLayer: layerId,
            depthMeters: Math.max(prev.depthMeters, layer.depthMeters),
          };
        }
        if (prev.coins < layer.unlockCost) {
          showToast(`Нужно ${formatNum(layer.unlockCost)} монет для перехода!`, 'rose');
          return prev;
        }
        soundEngine.playBossDefeat();
        setActiveBoss(null);
        setBlocks(generateGrid(layerId, statsRef.current.luckMult));
        setTargetBlockUid(null);
        showToast(`Открыт мир: ${layer.name}!`, 'teal');
        return {
          ...prev,
          coins: prev.coins - layer.unlockCost,
          unlockedLayers: [...prev.unlockedLayers, layerId],
          currentLayer: layerId,
          depthMeters: Math.max(prev.depthMeters, layer.depthMeters),
        };
      });
    },
    [showToast],
  );

  const hatchEgg = useCallback(
    (eggId: string): OwnedPet | null => {
      const egg = EGGS.find((e) => e.id === eggId);
      if (!egg) return null;
      const curr = stateRef.current;
      if (curr.coins < egg.costCoins || curr.crystals < egg.costCrystals) {
        showToast('Недостаточно ресурсов для покупки яйца!', 'rose');
        return null;
      }
      const pool = PET_TEMPLATES.filter((p) => p.eggId === eggId);
      const luck = statsRef.current.luckMult;
      const weights = pool.map((p) =>
        p.rarity === 'Common' ? p.weight : p.weight * luck,
      );
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let picked = pool[0];
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          picked = pool[i];
          break;
        }
      }
      const newPet: OwnedPet = {
        uid: `pet_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        templateId: picked.id,
        level: 1,
        tier: 'Normal',
      };
      showToast(`Вылупился питомец: ${picked.name}!`, 'teal');

      setState((prev) => {
        const nextEq =
          prev.equippedPetUids.length < 3
            ? [...prev.equippedPetUids, newPet.uid]
            : prev.equippedPetUids;
        return {
          ...prev,
          coins: prev.coins - egg.costCoins,
          crystals: prev.crystals - egg.costCrystals,
          pets: [newPet, ...prev.pets],
          equippedPetUids: nextEq,
        };
      });
      return newPet;
    },
    [showToast],
  );

  const toggleEquipPet = useCallback(
    (uid: string) => {
      setState((prev) => {
        if (prev.equippedPetUids.includes(uid)) {
          return {
            ...prev,
            equippedPetUids: prev.equippedPetUids.filter((id) => id !== uid),
          };
        }
        if (prev.equippedPetUids.length >= 3) {
          showToast('Можно экипировать максимум 3 питомцев!', 'rose');
          return prev;
        }
        soundEngine.playHit(true);
        return { ...prev, equippedPetUids: [...prev.equippedPetUids, uid] };
      });
    },
    [showToast],
  );

  const upgradePet = useCallback((uid: string) => {
    setState((prev) => {
      const idx = prev.pets.findIndex((p) => p.uid === uid);
      if (idx === -1) return prev;
      const pet = prev.pets[idx];
      if (pet.level >= 15) return prev;
      const tpl = PET_MAP[pet.templateId];
      if (!tpl) return prev;
      const cost = Math.floor(120 * tpl.profitMult * Math.pow(1.6, pet.level - 1));
      if (prev.coins < cost) return prev;
      soundEngine.playSell();
      const nextPets = [...prev.pets];
      nextPets[idx] = { ...pet, level: pet.level + 1 };
      return { ...prev, coins: prev.coins - cost, pets: nextPets };
    });
  }, []);

  const mergePets = useCallback(
    (templateId: string, tier: PetTier) => {
      if (tier === 'Divine') return;
      setState((prev) => {
        const matches = prev.pets.filter(
          (p) => p.templateId === templateId && p.tier === tier,
        );
        if (matches.length < 3) return prev;
        const consumed = new Set(matches.slice(0, 3).map((p) => p.uid));
        const maxLvl = Math.max(...matches.slice(0, 3).map((p) => p.level));
        const nextTier: PetTier = tier === 'Normal' ? 'Golden' : 'Divine';
        const created: OwnedPet = {
          uid: `pet_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          templateId,
          level: maxLvl,
          tier: nextTier,
        };
        const rest = prev.pets.filter((p) => !consumed.has(p.uid));
        let nextEq = prev.equippedPetUids.filter((id) => !consumed.has(id));
        if (nextEq.length < 3) nextEq = [...nextEq, created.uid];
        soundEngine.playBossDefeat();
        showToast(
          `Объединение успешно! Получен ${nextTier === 'Golden' ? 'Золотой' : 'Божественный'} питомец!`,
          'teal',
        );
        return {
          ...prev,
          pets: [created, ...rest],
          equippedPetUids: nextEq,
        };
      });
    },
    [showToast],
  );

  const executeTrade = useCallback(
    (offer: TradeOffer) => {
      setState((prev) => {
        if (prev.coins < offer.wantCoins) {
          showToast('Недостаточно монет для обмена!', 'rose');
          return prev;
        }
        const candidates = prev.pets.filter(
          (p) => PET_MAP[p.templateId]?.rarity === offer.wantRarity,
        );
        if (candidates.length < offer.wantCount) {
          showToast('Не хватает нужных питомцев для обмена!', 'rose');
          return prev;
        }
        const consumed = new Set(
          candidates.slice(0, offer.wantCount).map((p) => p.uid),
        );
        const created: OwnedPet = {
          uid: `pet_tr_${Date.now()}`,
          templateId: offer.offerTemplateId,
          level: 1,
          tier: offer.offerTier,
        };
        soundEngine.playBossDefeat();
        showToast(`Обмен с ${offer.traderName} завершён!`, 'teal');
        return {
          ...prev,
          coins: prev.coins - offer.wantCoins,
          crystals: prev.crystals + offer.bonusCrystals,
          pets: [created, ...prev.pets.filter((p) => !consumed.has(p.uid))],
          equippedPetUids: prev.equippedPetUids.filter((id) => !consumed.has(id)),
        };
      });
      setTradeOffers(generateTrades(stateRef.current.currentLayer));
    },
    [showToast],
  );

  const refreshTrades = useCallback(() => {
    setTradeOffers(generateTrades(stateRef.current.currentLayer));
  }, []);

  const claimAchievement = useCallback(
    (id: string) => {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      setState((prev) => {
        if (prev.claimedAchievements.includes(id)) return prev;
        if (getAchievementProgress(def, prev) < def.target) return prev;
        soundEngine.playBossDefeat();
        showToast(
          `Достижение "${def.name}": +${formatNum(def.rewardCoins)} м. и +${def.rewardCrystals} кр.!`,
          'gold',
        );
        return {
          ...prev,
          coins: prev.coins + def.rewardCoins,
          totalCoinsEarned: prev.totalCoinsEarned + def.rewardCoins,
          crystals: prev.crystals + def.rewardCrystals,
          claimedAchievements: [...prev.claimedAchievements, id],
        };
      });
    },
    [showToast],
  );

  const claimDailyReward = useCallback(() => {
    const today = getTodayKey();
    setState((prev) => {
      if (prev.claimedDailyToday && prev.lastLoginDate === today) {
        showToast('Сегодняшний подарок уже получен!', 'rose');
        return prev;
      }
      const nextStreak = prev.loginStreak >= 7 ? 1 : prev.loginStreak + 1;
      const rew = DAILY_REWARDS[Math.min(6, nextStreak - 1)];
      const bonusPets = [...prev.pets];
      const nextEq = [...prev.equippedPetUids];
      if (rew.bonusPetId && PET_MAP[rew.bonusPetId]) {
        const newPet: OwnedPet = {
          uid: `pet_daily_${Date.now()}`,
          templateId: rew.bonusPetId,
          level: 1,
          tier: 'Normal',
        };
        bonusPets.unshift(newPet);
        if (nextEq.length < 3) nextEq.push(newPet.uid);
      }
      soundEngine.playBossDefeat();
      showToast(
        `Ежедневный бонус (День ${nextStreak}): +${formatNum(rew.coins)} м. и +${rew.crystals} кр.!`,
        'teal',
      );
      return {
        ...prev,
        coins: prev.coins + rew.coins,
        totalCoinsEarned: prev.totalCoinsEarned + rew.coins,
        crystals: prev.crystals + rew.crystals,
        pets: bonusPets,
        equippedPetUids: nextEq,
        loginStreak: nextStreak,
        lastLoginDate: today,
        claimedDailyToday: true,
      };
    });
  }, [showToast]);

  const performRebirth = useCallback(() => {
    const s = statsRef.current;
    if (!s.canRebirth) {
      showToast(`Накопите ${formatNum(s.rebirthCost)} монет для Rebirth!`, 'rose');
      return;
    }
    const reward = s.rebirthCrystals;
    soundEngine.playBossDefeat();
    showToast(`Rebirth выполнен! Получено +${reward} кристаллов!`, 'teal');
    setActiveBoss(null);
    setBlocks(generateGrid('stone_mine', 1));
    setTargetBlockUid(null);
    setState((prev) => ({
      ...prev,
      coins: 0,
      crystals: prev.crystals + reward,
      rebirths: prev.rebirths + 1,
      currentLayer: 'stone_mine',
      unlockedLayers: ['stone_mine'],
      equippedPickaxe: 'wood',
      ownedPickaxes: ['wood'],
      equippedBackpack: 'starter_bag',
      ownedBackpacks: ['starter_bag'],
      upgrades: {},
      inventory: {},
    }));
  }, [showToast]);

  const buyRebirthUpgrade = useCallback((id: string) => {
    const def = REBIRTH_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    setState((prev) => {
      const lvl = prev.rebirthUpgrades[id] || 0;
      if (lvl >= def.maxLevel) return prev;
      const cost = getCost(def.baseCost, def.costGrowth, lvl);
      if (prev.crystals < cost) return prev;
      soundEngine.playSell();
      return {
        ...prev,
        crystals: prev.crystals - cost,
        rebirthUpgrades: { ...prev.rebirthUpgrades, [id]: lvl + 1 },
      };
    });
  }, []);

  const setGraphicsQuality = useCallback((graphicsQuality: GraphicsQuality) => {
    setState((prev) => ({ ...prev, graphicsQuality }));
  }, []);

  const setPlayerName = useCallback((playerName: string) => {
    const clean = playerName.trim().slice(0, 18) || 'Шахтёр';
    setState((prev) => ({ ...prev, playerName: clean }));
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const resetSave = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setActiveBoss(null);
    setBlocks(generateGrid('stone_mine', 1));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Сохранение сброшено!', 'rose');
  }, [showToast]);

  return {
    state,
    stats,
    blocks,
    targetBlockUid,
    setTargetBlockUid,
    activeBoss,
    timedEvent,
    toast,
    tradeOffers,
    hitBlocksInternal,
    hitBoss,
    summonBoss,
    spawnSecretRoom,
    sellAllOres,
    buyOrEquipPickaxe,
    buyOrEquipBackpack,
    buyUpgrade,
    selectOrUnlockLayer,
    hatchEgg,
    toggleEquipPet,
    upgradePet,
    mergePets,
    executeTrade,
    refreshTrades,
    claimAchievement,
    claimDailyReward,
    performRebirth,
    buyRebirthUpgrade,
    setGraphicsQuality,
    setPlayerName,
    toggleSound,
    resetSave,
  };
}
