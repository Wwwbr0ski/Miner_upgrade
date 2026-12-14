import { useMemo, useState } from 'react';
import {
  EGGS,
  formatNum,
  PET_MAP,
  PET_TEMPLATES,
  RARITY_INFO,
  TIER_NAMES,
} from '../game/mineData';
import { getPetStats } from '../game/useMineState';
import { EggDef, GameState, OreRarity, OwnedPet, PetTier, TradeOffer } from '../game/types';
import { EggHatchOverlay, PetIllustration } from './EggHatchOverlay';
import { ArrowUpCircle, Combine, Egg, Handshake, RefreshCw } from 'lucide-react';

export function MinePetsPanel({
  state,
  luckMult,
  tradeOffers,
  onHatch,
  onToggleEquip,
  onUpgradePet,
  onMergePets,
  onExecuteTrade,
  onRefreshTrades,
}: {
  state: GameState;
  luckMult: number;
  tradeOffers: TradeOffer[];
  onHatch: (eggId: string) => OwnedPet | null;
  onToggleEquip: (uid: string) => void;
  onUpgradePet: (uid: string) => void;
  onMergePets: (templateId: string, tier: PetTier) => void;
  onExecuteTrade: (offer: TradeOffer) => void;
  onRefreshTrades: () => void;
}) {
  const [tab, setTab] = useState<'eggs' | 'pets' | 'merge' | 'trade'>('eggs');
  const [lastPet, setLastPet] = useState<OwnedPet | null>(null);
  const [hatchSession, setHatchSession] = useState<{
    egg: EggDef;
    pet: OwnedPet;
    wasAutoEquipped: boolean;
  } | null>(null);
  const [rarityFilter, setRarityFilter] = useState<OreRarity | 'All'>('All');

  const uniqueOwnedCount = useMemo(
    () => new Set(state.pets.map((p) => p.templateId)).size,
    [state.pets],
  );

  const mergeGroups = useMemo(() => {
    const map = new Map<string, { templateId: string; tier: PetTier; count: number }>();
    for (const p of state.pets) {
      if (p.tier === 'Divine') continue;
      const k = `${p.templateId}__${p.tier}`;
      const ex = map.get(k);
      if (ex) ex.count += 1;
      else map.set(k, { templateId: p.templateId, tier: p.tier, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [state.pets]);

  const filteredPets = useMemo(() => {
    if (rarityFilter === 'All') return state.pets;
    return state.pets.filter((p) => PET_MAP[p.templateId]?.rarity === rarityFilter);
  }, [state.pets, rarityFilter]);

  const handleOpenEgg = (eggId: string) => {
    const egg = EGGS.find((e) => e.id === eggId);
    if (!egg) return;
    const wasAutoEquipped = state.equippedPetUids.length < 3;
    const res = onHatch(eggId);
    if (res) {
      setLastPet(res);
      setHatchSession({ egg, pet: res, wasAutoEquipped });
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl overflow-x-auto max-w-full">
          <button
            onClick={() => setTab('eggs')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'eggs' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Яйца (7)
          </button>
          <button
            onClick={() => setTab('pets')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'pets' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Питомцы ({state.pets.length})
          </button>
          <button
            onClick={() => setTab('merge')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'merge' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Объединение
          </button>
          <button
            onClick={() => setTab('trade')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'trade' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Торговля
          </button>
        </div>
        <div className="text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap">
          Надето: {state.equippedPetUids.length}/3 · Видов: {uniqueOwnedCount}/{PET_TEMPLATES.length}
        </div>
      </div>

      <div className="mt-3.5 flex-1 overflow-y-auto custom-scroll pr-1">
        {tab === 'eggs' && (
          <div className="space-y-3">
            {!hatchSession && lastPet && PET_MAP[lastPet.templateId] && (
              <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/60 text-xs text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PetIllustration template={PET_MAP[lastPet.templateId]} size={34} />
                  <span className="truncate">
                    Последний: <strong>{PET_MAP[lastPet.templateId].name}</strong> (
                    <span style={{ color: RARITY_INFO[PET_MAP[lastPet.templateId].rarity].color }}>
                      {RARITY_INFO[PET_MAP[lastPet.templateId].rarity].label}
                    </span>
                    )
                  </span>
                </div>
                <span className="font-mono font-bold text-amber-300 shrink-0">
                  x{PET_MAP[lastPet.templateId].profitMult} прибыли
                </span>
              </div>
            )}

            {EGGS.map((egg) => {
              const canBuy =
                !hatchSession &&
                state.coins >= egg.costCoins &&
                state.crystals >= egg.costCrystals;
              const pool = PET_TEMPLATES.filter((p) => p.eggId === egg.id);
              const totalWeight = pool.reduce(
                (sum, p) => sum + (p.rarity === 'Common' ? p.weight : p.weight * luckMult),
                0,
              );

              return (
                <div
                  key={egg.id}
                  className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <svg
                        width="32"
                        height="38"
                        viewBox="0 0 148 176"
                        fill="none"
                        className="shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                      >
                        <path
                          d="M74 10 C106 10, 134 62, 134 108 C134 146, 108 166, 74 166 C40 166, 14 146, 14 108 C14 62, 42 10, 74 10 Z"
                          fill={egg.color}
                          stroke={egg.accent}
                          strokeWidth="7"
                        />
                        <ellipse cx="52" cy="70" rx="12" ry="16" fill={egg.accent} opacity="0.45" />
                        <ellipse cx="96" cy="98" rx="12" ry="10" fill={egg.accent} opacity="0.35" />
                      </svg>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white truncate">{egg.name}</h4>
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {egg.costCrystals > 0
                            ? `${formatNum(egg.costCoins)} м. + ${egg.costCrystals} кр.`
                            : `${formatNum(egg.costCoins)} монет`}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenEgg(egg.id)}
                      disabled={!canBuy}
                      className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 ${
                        canBuy
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Egg className="w-4 h-4" /> Открыть
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    {pool.map((p) => {
                      const effW = p.rarity === 'Common' ? p.weight : p.weight * luckMult;
                      const pct = ((effW / Math.max(0.01, totalWeight)) * 100).toFixed(
                        effW / totalWeight < 0.01 ? 2 : 1,
                      );
                      return (
                        <span key={p.id}>
                          <span style={{ color: RARITY_INFO[p.rarity].color }}>{p.name}</span>{' '}
                          <span className="font-mono text-slate-300">{pct}%</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'pets' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                ['All', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythical', 'Secret'] as const
              ).map((r) => (
                <button
                  key={r}
                  onClick={() => setRarityFilter(r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    rarityFilter === r
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  {r === 'All' ? 'Все' : RARITY_INFO[r].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredPets.length === 0 ? (
                <div className="col-span-full text-center py-10 text-sm text-slate-400">
                  {state.pets.length === 0
                    ? 'Питомцев пока нет — купите яйцо!'
                    : 'Нет питомцев выбранной редкости.'}
                </div>
              ) : (
                filteredPets.map((pet) => {
                  const tpl = PET_MAP[pet.templateId];
                  if (!tpl) return null;
                  const equipped = state.equippedPetUids.includes(pet.uid);
                  const ps = getPetStats(pet);
                  const upgCost = Math.floor(120 * tpl.profitMult * Math.pow(1.6, pet.level - 1));
                  const canUpg = pet.level < 15 && state.coins >= upgCost;
                  const rInfo = RARITY_INFO[tpl.rarity];
                  return (
                    <div
                      key={pet.uid}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                        equipped
                          ? 'bg-amber-500/12 border-amber-400/60'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <PetIllustration template={tpl} size={46} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-white truncate">{tpl.name}</h4>
                            <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                              x{ps.profit}
                            </span>
                          </div>
                          <div className="text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span style={{ color: rInfo.color }}>{rInfo.label}</span>
                            <span className="text-slate-500">·</span>
                            <span className="text-slate-300">{TIER_NAMES[pet.tier]}</span>
                            <span className="text-slate-500">·</span>
                            <span className="text-slate-300 font-mono">Ур. {pet.level}/15</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                            Удача +{Math.round(ps.luck * 100)}% · Скорость +{Math.round(ps.speed * 100)}%
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onToggleEquip(pet.uid)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/15 hover:bg-white/25 text-white'
                          }`}
                        >
                          {equipped ? 'Снять' : 'Надеть'}
                        </button>
                        <button
                          onClick={() => onUpgradePet(pet.uid)}
                          disabled={!canUpg}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono flex items-center gap-1 cursor-pointer ${
                            pet.level >= 15
                              ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                              : canUpg
                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                : 'bg-white/10 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          {pet.level >= 15 ? 'МАКС' : formatNum(upgCost)}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'merge' && (
          <div className="space-y-2.5">
            {mergeGroups.length === 0 ? (
              <div className="text-center py-10 text-sm text-slate-400">
                Нет питомцев для слияния. Нужно 3 одинаковых питомца.
              </div>
            ) : (
              mergeGroups.map((g) => {
                const tpl = PET_MAP[g.templateId];
                if (!tpl) return null;
                const ready = g.count >= 3;
                return (
                  <div
                    key={`${g.templateId}_${g.tier}`}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {tpl.name} ({TIER_NAMES[g.tier]})
                      </div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums">
                        Собрано: {g.count}/3 →{' '}
                        {g.tier === 'Normal' ? 'Золотой (x2.2)' : 'Божественный (x5.0)'}
                      </div>
                    </div>
                    <button
                      onClick={() => onMergePets(g.templateId, g.tier)}
                      disabled={!ready}
                      className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        ready
                          ? 'bg-purple-500 hover:bg-purple-400 text-white'
                          : 'bg-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Combine className="w-3.5 h-3.5" /> Объединить
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'trade' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300">
                Обменивайте питомцев с шахтёрами на редких и кристаллы.
              </span>
              <button
                onClick={onRefreshTrades}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Обновить
              </button>
            </div>

            {tradeOffers.map((o) => {
              const offerTpl = PET_MAP[o.offerTemplateId];
              if (!offerTpl) return null;
              const haveCount = state.pets.filter(
                (p) => PET_MAP[p.templateId]?.rarity === o.wantRarity,
              ).length;
              const canTrade = haveCount >= o.wantCount && state.coins >= o.wantCoins;

              return (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-slate-400">{o.traderName}</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      Даёт: {offerTpl.name} ({TIER_NAMES[o.offerTier]}) + {o.bonusCrystals} кр.
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                      Просит: {o.wantCount}x {RARITY_INFO[o.wantRarity].label} (есть {haveCount}) +{' '}
                      {formatNum(o.wantCoins)} м.
                    </div>
                  </div>
                  <button
                    onClick={() => onExecuteTrade(o)}
                    disabled={!canTrade}
                    className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      canTrade
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Handshake className="w-4 h-4" /> Обменять
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {hatchSession && (
        <EggHatchOverlay
          egg={hatchSession.egg}
          pet={hatchSession.pet}
          wasAutoEquipped={hatchSession.wasAutoEquipped}
          canOpenAnother={
            state.coins >= hatchSession.egg.costCoins &&
            state.crystals >= hatchSession.egg.costCrystals
          }
          onClose={() => setHatchSession(null)}
          onOpenAnother={() => handleOpenEgg(hatchSession.egg.id)}
        />
      )}
    </div>
  );
}
