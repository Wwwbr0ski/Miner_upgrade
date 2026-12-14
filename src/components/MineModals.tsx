import { useState } from 'react';
import {
  ACHIEVEMENTS,
  BACKPACKS,
  DAILY_REWARDS,
  formatNum,
  getCost,
  LEADERBOARD_NPCS,
  MINE_LAYERS,
  ORE_MAP,
  ORES,
  PICKAXES,
  RARITY_INFO,
  REBIRTH_UPGRADES,
  UPGRADES,
} from '../game/mineData';
import { BackpackId, GameState, GraphicsQuality, LayerId, PickaxeId } from '../game/types';
import { getAchievementProgress } from '../game/useMineState';
import {
  Award,
  Backpack,
  Calendar,
  Check,
  Coins,
  Gem,
  Lock,
  Monitor,
  Pickaxe,
  Skull,
  Sparkles,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';

export function InventoryPanel({
  state,
  profitMult,
  backpackUsed,
  backpackCapacity,
  onSellAll,
}: {
  state: GameState;
  profitMult: number;
  backpackUsed: number;
  backpackCapacity: number;
  onSellAll: () => void;
}) {
  const entries = ORES.filter((o) => (state.inventory[o.id] || 0) > 0);
  const totalValue = entries.reduce(
    (sum, o) => sum + Math.floor(o.value * (state.inventory[o.id] || 0) * profitMult),
    0,
  );
  const isFull = backpackUsed >= backpackCapacity;

  return (
    <div className="flex flex-col h-full gap-3.5">
      <div className="p-4 rounded-xl bg-white/[0.05] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <span>
              Рюкзак:{' '}
              <span
                className={`font-mono tabular-nums ${
                  isFull ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {backpackUsed} / {backpackCapacity}
              </span>
            </span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
            Стоимость всех руд: {formatNum(totalValue)} монет (множитель x{profitMult.toFixed(2)})
          </div>
          {isFull && (
            <div className="text-xs text-rose-400 mt-1 font-semibold">
              Рюкзак заполнен — добыча остановлена! Продайте руду или улучшите рюкзак.
            </div>
          )}
        </div>
        <button
          onClick={onSellAll}
          disabled={totalValue === 0}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            totalValue > 0
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              : 'bg-white/10 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Coins className="w-4 h-4" /> Продать всё ({formatNum(totalValue)})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll pr-1">
        {entries.length === 0 ? (
          <div className="text-center py-12 text-sm text-slate-400">
            Ваш рюкзак пуст. Подойдите к блокам в шахте и добудьте руду!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {entries.map((ore) => {
              const count = state.inventory[ore.id] || 0;
              const r = RARITY_INFO[ore.rarity];
              const unitVal = Math.floor(ore.value * profitMult);
              const stackVal = Math.floor(ore.value * count * profitMult);
              return (
                <div
                  key={ore.id}
                  className="p-3.5 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-sm shrink-0"
                      style={{ backgroundColor: ore.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{ore.name}</div>
                      <div className="text-xs" style={{ color: r.color }}>
                        {r.label} · {count} шт. ({formatNum(unitVal)}/шт)
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold font-mono tabular-nums text-amber-300 shrink-0">
                    {formatNum(stackVal)} м.
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function PickaxeShopPanel({
  state,
  onBuyOrEquip,
}: {
  state: GameState;
  onBuyOrEquip: (id: PickaxeId) => void;
}) {
  const [filter, setFilter] = useState<
    'all' | 'explosive' | 'fire_burn' | 'laser_hard' | 'crystal_luck'
  >('all');

  const filtered = PICKAXES.filter((p) => {
    if (filter === 'all') return true;
    return p.abilityType === filter || p.abilityType === 'divine_all';
  });

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', `Все (${PICKAXES.length})`],
            ['explosive', 'Взрывные'],
            ['fire_burn', 'Огненные'],
            ['laser_hard', 'Лазерные'],
            ['crystal_luck', 'Кристальные'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === key
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white/8 text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 overflow-y-auto custom-scroll pr-1 flex-1">
        {filtered.map((p) => {
          const owned = state.ownedPickaxes.includes(p.id);
          const equipped = state.equippedPickaxe === p.id;
          const canBuy = state.coins >= p.costCoins && state.crystals >= p.costCrystals;

          return (
            <div
              key={p.id}
              className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                equipped
                  ? 'bg-amber-500/12 border-amber-400/60'
                  : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Pickaxe className="w-4 h-4 shrink-0" style={{ color: p.headColor }} />
                  <h4 className="text-sm font-bold text-white truncate">
                    #{p.tier} {p.name}
                  </h4>
                </div>
                <div className="text-xs text-slate-300 mt-1 font-mono tabular-nums">
                  Урон: {formatNum(p.damage)} · Скорость: {p.speed}/с
                </div>
                <div className="text-xs text-amber-300 mt-0.5">
                  {p.effectName}: <span className="text-slate-400">{p.effectDesc}</span>
                </div>
              </div>

              <button
                onClick={() => onBuyOrEquip(p.id)}
                disabled={!owned && !canBuy}
                className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                  equipped
                    ? 'bg-amber-500 text-slate-950'
                    : owned
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : canBuy
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {equipped
                  ? 'Надето'
                  : owned
                    ? 'Надеть'
                    : p.costCrystals > 0
                      ? `${formatNum(p.costCoins)} м. + ${p.costCrystals} кр.`
                      : `${formatNum(p.costCoins)} мон.`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BackpackShopPanel({
  state,
  backpackUsed,
  backpackCapacity,
  onBuyOrEquip,
  onBuyBackpackUpgrade,
}: {
  state: GameState;
  backpackUsed: number;
  backpackCapacity: number;
  onBuyOrEquip: (id: BackpackId) => void;
  onBuyBackpackUpgrade: (id: string) => void;
}) {
  const bagUpg = UPGRADES.find((u) => u.id === 'backpack');
  const bagLvl = state.upgrades['backpack'] || 0;
  const bagMaxed = bagUpg ? bagLvl >= bagUpg.maxLevel : true;
  const bagCost = bagUpg ? getCost(bagUpg.baseCost, bagUpg.costGrowth, bagLvl) : 0;
  const canBuyUpg = bagUpg && !bagMaxed && state.coins >= bagCost;

  return (
    <div className="flex flex-col h-full gap-3">
      {bagUpg && (
        <div className="p-3.5 rounded-xl bg-white/[0.05] border border-emerald-400/35 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Backpack className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Текущий объём:{' '}
                <span className="text-emerald-300 font-mono tabular-nums">
                  {backpackUsed} / {backpackCapacity}
                </span>
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Прокачка «{bagUpg.name}»: Ур. {bagLvl}/{bagUpg.maxLevel} (
              <span className="text-emerald-300 font-mono tabular-nums">
                {bagUpg.effectLabel(bagLvl)}
              </span>
              )
            </div>
          </div>
          <button
            onClick={() => onBuyBackpackUpgrade('backpack')}
            disabled={!canBuyUpg}
            className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
              bagMaxed
                ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                : canBuyUpg
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            {bagMaxed ? 'Улучшение МАКС' : `+18 мест (${formatNum(bagCost)} м.)`}
          </button>
        </div>
      )}

      <div className="space-y-2.5 overflow-y-auto custom-scroll pr-1 flex-1">
        {BACKPACKS.map((b) => {
          const owned = state.ownedBackpacks.includes(b.id);
          const equipped = state.equippedBackpack === b.id;
          const canBuy = state.coins >= b.costCoins && state.crystals >= b.costCrystals;

          return (
            <div
              key={b.id}
              className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                equipped
                  ? 'bg-emerald-500/12 border-emerald-400/60'
                  : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Backpack className="w-4 h-4 shrink-0" style={{ color: b.color }} />
                  <h4 className="text-sm font-bold text-white truncate">
                    #{b.tier} {b.name}
                  </h4>
                </div>
                <div className="text-xs text-emerald-300 mt-1 font-mono tabular-nums">
                  Базовая вместимость: {formatNum(b.capacity)} руд
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{b.description}</div>
              </div>

              <button
                onClick={() => onBuyOrEquip(b.id)}
                disabled={!owned && !canBuy}
                className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                  equipped
                    ? 'bg-emerald-500 text-slate-950'
                    : owned
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : canBuy
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {equipped
                  ? 'Надето'
                  : owned
                    ? 'Надеть'
                    : b.costCrystals > 0
                      ? `${formatNum(b.costCoins)} м. + ${b.costCrystals} кр.`
                      : `${formatNum(b.costCoins)} мон.`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function UpgradesPanel({
  state,
  onBuyUpgrade,
}: {
  state: GameState;
  onBuyUpgrade: (id: string) => void;
}) {
  return (
    <div className="space-y-2.5 overflow-y-auto custom-scroll pr-1 h-full">
      {UPGRADES.map((u) => {
        const lvl = state.upgrades[u.id] || 0;
        const maxed = lvl >= u.maxLevel;
        const cost = getCost(u.baseCost, u.costGrowth, lvl);
        const canBuy = !maxed && state.coins >= cost;
        return (
          <div
            key={u.id}
            className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" />
                <h4 className="text-sm font-bold text-white truncate">{u.name}</h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {u.description} · Ур. {lvl}/{u.maxLevel} ·{' '}
                <span className="text-sky-300 font-mono tabular-nums">
                  {u.effectLabel(lvl)}
                </span>
              </p>
            </div>
            <button
              onClick={() => onBuyUpgrade(u.id)}
              disabled={!canBuy}
              className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                maxed
                  ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                  : canBuy
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                    : 'bg-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              {maxed ? 'МАКС' : `${formatNum(cost)} мон.`}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function MineMapPanel({
  state,
  hasActiveBoss,
  onSelectOrUnlockLayer,
  onSummonBoss,
  onSpawnSecretRoom,
}: {
  state: GameState;
  hasActiveBoss: boolean;
  onSelectOrUnlockLayer: (id: LayerId) => void;
  onSummonBoss: () => void;
  onSpawnSecretRoom: () => void;
}) {
  return (
    <div className="flex flex-col h-full gap-3">
      <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-300 leading-relaxed">
          <span className="font-bold text-white">Портал в 15 рудных миров.</span> Чем глубже мир, тем прочнее блоки (выше HP) и тем дороже руды (до x4.50 цены).
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            onClick={onSummonBoss}
            disabled={hasActiveBoss}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              hasActiveBoss
                ? 'bg-white/10 text-slate-500 cursor-not-allowed'
                : 'bg-rose-500 hover:bg-rose-400 text-white'
            }`}
          >
            <Skull className="w-3.5 h-3.5" /> {hasActiveBoss ? 'Босс в шахте' : 'Вызвать Босса'}
          </button>
          <button
            onClick={onSpawnSecretRoom}
            disabled={state.crystals < 3}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              state.crystals >= 3
                ? 'bg-teal-400 hover:bg-teal-300 text-slate-950'
                : 'bg-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Секрет. комната (3 кр.)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto custom-scroll pr-1 flex-1">
        {MINE_LAYERS.map((l) => {
          const unlocked = state.unlockedLayers.includes(l.id);
          const active = state.currentLayer === l.id;
          const canBuy = state.coins >= l.unlockCost;
          const sigOre = ORE_MAP[l.signatureOreId];
          const worldMult = 1 + l.index * 0.25;
          const sigVal = sigOre ? Math.floor(sigOre.value * worldMult) : 0;

          return (
            <div
              key={l.id}
              className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                active
                  ? 'bg-sky-500/12 border-sky-400/60'
                  : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0"
                      style={{ backgroundColor: l.accentColor }}
                    />
                    <h4 className="text-sm font-bold text-white truncate">
                      {l.index + 1}. {l.name}
                    </h4>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {formatNum(l.depthMeters)} м
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{l.description}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                  <span className="text-rose-300">Сложность: {formatNum(l.baseBlockHp)} HP</span>
                  {sigOre && (
                    <span className="text-amber-300">
                      {sigOre.name}: {formatNum(sigVal)} м. (x{worldMult.toFixed(2)})
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                  Босс: {l.bossName} (+{formatNum(l.bossRewardCoins)} м. / +{l.bossRewardCrystals} кр.)
                </div>
              </div>

              <button
                onClick={() => onSelectOrUnlockLayer(l.id)}
                disabled={!unlocked && !canBuy}
                className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-sky-400 text-slate-950'
                    : unlocked
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : canBuy
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {active ? (
                  <>
                    <Check className="w-4 h-4" /> Вы в этом мире
                  </>
                ) : unlocked ? (
                  'Телепортироваться'
                ) : (
                  <>
                    <Lock className="w-4 h-4" /> Открыть за {formatNum(l.unlockCost)} м.
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AchievementsPanel({
  state,
  onClaimAchievement,
}: {
  state: GameState;
  onClaimAchievement: (id: string) => void;
}) {
  return (
    <div className="space-y-2.5 overflow-y-auto custom-scroll pr-1 h-full">
      {ACHIEVEMENTS.map((ach) => {
        const claimed = state.claimedAchievements.includes(ach.id);
        const curr = getAchievementProgress(ach, state);
        const pct = Math.min(100, Math.floor((curr / ach.target) * 100));
        const ready = !claimed && curr >= ach.target;

        return (
          <div
            key={ach.id}
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              claimed
                ? 'bg-emerald-500/8 border-emerald-500/30'
                : ready
                  ? 'bg-amber-500/12 border-amber-400/60'
                  : 'bg-white/[0.04] border-white/10'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                <h4 className="text-sm font-bold text-white truncate">{ach.name}</h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-300 shrink-0">
                  {formatNum(Math.min(curr, ach.target))} / {formatNum(ach.target)}
                </span>
              </div>
            </div>

            <button
              onClick={() => onClaimAchievement(ach.id)}
              disabled={!ready}
              className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                claimed
                  ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                  : ready
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              {claimed
                ? 'Получено'
                : `+${formatNum(ach.rewardCoins)} м. +${ach.rewardCrystals} кр.`}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function DailyAndLeaderboardPanel({
  state,
  onClaimDaily,
}: {
  state: GameState;
  onClaimDaily: () => void;
}) {
  const [subTab, setSubTab] = useState<'daily' | 'leaderboard'>('daily');

  const board = [
    ...LEADERBOARD_NPCS.map((n) => ({ ...n, isMe: false })),
    {
      name: `${state.playerName} (Вы)`,
      depthMeters: state.depthMeters,
      totalCoins: state.totalCoinsEarned,
      rebirths: state.rebirths,
      isMe: true,
    },
  ].sort((a, b) => b.totalCoins - a.totalCoins);

  const nextDayIndex = state.loginStreak >= 7 ? 0 : state.loginStreak;

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl w-fit">
        <button
          onClick={() => setSubTab('daily')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
            subTab === 'daily' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" /> Бонус за вход
        </button>
        <button
          onClick={() => setSubTab('leaderboard')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
            subTab === 'leaderboard'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" /> Таблица рекордов
        </button>
      </div>

      {subTab === 'daily' ? (
        <div className="flex-1 overflow-y-auto custom-scroll pr-1 space-y-3">
          <div className="p-4 rounded-xl bg-white/[0.05] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-white">
                Серия входов: <span className="text-amber-300 font-mono">{state.loginStreak} / 7 дн.</span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Заходите каждый день за монетами, кристаллами и редким питомцем на 7-й день!
              </div>
            </div>
            <button
              onClick={onClaimDaily}
              disabled={state.claimedDailyToday}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                !state.claimedDailyToday
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              {state.claimedDailyToday ? 'Сегодня получено' : 'Забрать награду'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARDS.map((d, idx) => {
              const past = idx < state.loginStreak;
              const isToday = !state.claimedDailyToday && idx === nextDayIndex;
              return (
                <div
                  key={d.day}
                  className={`p-3 rounded-xl border text-center ${
                    isToday
                      ? 'bg-amber-500/15 border-amber-400'
                      : past
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{d.label}</div>
                  <div className="text-xs font-mono text-amber-300 mt-1">
                    +{formatNum(d.coins)} м.
                  </div>
                  <div className="text-xs font-mono text-cyan-300">+{d.crystals} кр.</div>
                  {d.bonusPetId && (
                    <div className="text-[11px] text-rose-300 mt-1 font-semibold">
                      + Легенд. питомец
                    </div>
                  )}
                  {past && (
                    <div className="text-[10px] text-emerald-300 mt-1 font-bold">ЗАБРАНО</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto custom-scroll pr-1 space-y-2">
          {board.map((row, i) => (
            <div
              key={row.name}
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                row.isMe
                  ? 'bg-amber-500/15 border-amber-400/70'
                  : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center font-mono text-xs font-bold text-amber-300 shrink-0">
                  #{i + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{row.name}</div>
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    Глубина {formatNum(row.depthMeters)} м · Rebirth {row.rebirths}
                  </div>
                </div>
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-amber-300 shrink-0">
                {formatNum(row.totalCoins)} м.
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsPanel({
  state,
  onChangeGraphics,
  onToggleSound,
  onChangeName,
  onResetSave,
}: {
  state: GameState;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onToggleSound: () => void;
  onChangeName: (name: string) => void;
  onResetSave: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-4 overflow-y-auto custom-scroll pr-1 h-full">
      <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Monitor className="w-4 h-4 text-sky-400" /> Качество графики (Оптимизация)
        </div>
        <p className="text-xs text-slate-400">
          Снизьте качество на слабых устройствах или телефонах для максимальной плавности FPS.
        </p>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {(
            [
              ['low', 'Низкое', 'Без теней, 1x разрешение'],
              ['medium', 'Среднее', 'Тени, 1.4x разрешение'],
              ['high', 'Высокое', 'Макс. детализация и частицы'],
            ] as const
          ).map(([q, title, desc]) => (
            <button
              key={q}
              onClick={() => onChangeGraphics(q)}
              className={`p-3 rounded-xl border text-left cursor-pointer ${
                state.graphicsQuality === q
                  ? 'bg-sky-500/18 border-sky-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/8'
              }`}
            >
              <div className="text-xs font-bold">{title}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">Звуковые эффекты</div>
          <div className="text-xs text-slate-400">Удары кирки, добыча руды и победа над боссами</div>
        </div>
        <button
          onClick={onToggleSound}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer ${
            state.soundEnabled
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-white/10 text-slate-300'
          }`}
        >
          {state.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          {state.soundEnabled ? 'Включён' : 'Выключен'}
        </button>
      </div>

      <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
        <label className="text-sm font-bold text-white block">Имя шахтёра в рейтинге</label>
        <input
          type="text"
          value={state.playerName}
          maxLength={18}
          onChange={(e) => onChangeName(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
        />
      </div>

      <div className="p-4 rounded-xl bg-rose-500/8 border border-rose-500/30 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-rose-200">Сброс прогресса</div>
          <div className="text-xs text-slate-400">Полностью удаляет текущее сохранение</div>
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
          >
            Сбросить
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onResetSave();
                setConfirmReset(false);
              }}
              className="px-3 py-2 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              Подтвердить
            </button>
            <button
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 rounded-lg bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Отмена
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function MineRebirthPanel({
  state,
  rebirthCost,
  canRebirth,
  rebirthCrystals,
  onRebirth,
  onBuyRebirthUpgrade,
}: {
  state: GameState;
  rebirthCost: number;
  canRebirth: boolean;
  rebirthCrystals: number;
  onRebirth: () => void;
  onBuyRebirthUpgrade: (id: string) => void;
}) {
  const pct = Math.min(100, Math.floor((state.coins / rebirthCost) * 100));
  return (
    <div className="flex flex-col h-full gap-4">
      <div className="p-4 rounded-xl bg-white/[0.05] border border-white/10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="font-display font-bold text-base text-white">
              Перерождение (Rebirth {state.rebirths})
            </h4>
            <p className="text-xs text-slate-300 mt-0.5">
              Сбрасывает монеты, кирки, миры и обычные улучшения. Сохраняет питомцев, кристаллы, уровень и бонусы Rebirth!
            </p>
          </div>
          <div className="text-right font-mono tabular-nums shrink-0">
            <div className="text-xs text-slate-400">Постоянный бонус</div>
            <div className="text-base font-bold text-cyan-300">
              x{(1 + state.rebirths * 0.75).toFixed(2)}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex justify-between text-xs font-mono tabular-nums text-slate-300 mb-1">
            <span>{formatNum(state.coins)} / {formatNum(rebirthCost)} монет</span>
            <span>{pct}%</span>
          </div>
          <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <button
          onClick={onRebirth}
          disabled={!canRebirth}
          className={`mt-3 w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
            canRebirth
              ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
              : 'bg-white/10 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Gem className="w-4 h-4" />
          {canRebirth
            ? `Совершить Rebirth (+${rebirthCrystals} кристаллов)`
            : `Нужно ${formatNum(rebirthCost)} монет`}
        </button>
      </div>

      <div className="text-xs text-slate-300">
        Магазин за кристаллы (баланс:{' '}
        <strong className="text-cyan-300 font-mono tabular-nums">{state.crystals}</strong>)
      </div>

      <div className="space-y-2.5 overflow-y-auto custom-scroll pr-1 flex-1">
        {REBIRTH_UPGRADES.map((u) => {
          const lvl = state.rebirthUpgrades[u.id] || 0;
          const maxed = lvl >= u.maxLevel;
          const cost = getCost(u.baseCost, u.costGrowth, lvl);
          const canBuy = !maxed && state.crystals >= cost;
          return (
            <div
              key={u.id}
              className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">{u.name}</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  {u.description} · Ур. {lvl}/{u.maxLevel}
                </p>
              </div>
              <button
                onClick={() => onBuyRebirthUpgrade(u.id)}
                disabled={!canBuy}
                className={`px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                  maxed
                    ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                    : canBuy
                      ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {maxed ? 'МАКС' : `${cost} крист.`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
