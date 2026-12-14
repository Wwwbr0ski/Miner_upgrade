import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  ChevronDown,
  ChevronUp,
  Coins,
  Egg,
  Gem,
  LocateFixed,
  Map,
  Package,
  Pickaxe,
  RotateCcw,
  Settings,
  Sparkles,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  ArrowUpFromLine,
} from 'lucide-react';
import {
  AchievementsPanel,
  BackpackShopPanel,
  DailyAndLeaderboardPanel,
  InventoryPanel,
  MineMapPanel,
  MineRebirthPanel,
  PickaxeShopPanel,
  SettingsPanel,
  UpgradesPanel,
} from './components/MineModals';
import { MinePetsPanel } from './components/MinePetsModal';
import { formatNum, MINE_LAYERS, ORE_MAP, RARITY_INFO } from './game/mineData';
import { FloatingFeedback, StandType } from './game/types';
import { useMineState } from './game/useMineState';
import { MineWorldScene } from './three/MineWorldScene';

type ModalTab =
  | 'inventory'
  | 'shop'
  | 'backpacks'
  | 'upgrades'
  | 'pets'
  | 'rebirth'
  | 'map'
  | 'achievements'
  | 'daily'
  | 'settings'
  | null;

function VirtualJoystick({
  moveVectorRef,
}: {
  moveVectorRef: React.MutableRefObject<{ x: number; z: number }>;
}) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, sprint: false });
  const activePointerRef = useRef<number | null>(null);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const sprint = Math.hypot(nx, ny) > 0.88;
    setKnob({ x: dx, y: dy, sprint });
    moveVectorRef.current.x = nx;
    moveVectorRef.current.z = ny;
  };

  const reset = () => {
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0, sprint: false });
    moveVectorRef.current.x = 0;
    moveVectorRef.current.z = 0;
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        activePointerRef.current = e.pointerId;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className={`pointer-events-auto relative w-28 h-28 sm:w-30 sm:h-30 rounded-full bg-[#0b101b]/92 border-2 flex items-center justify-center touch-none select-none shrink-0 transition-colors ${
        knob.sprint ? 'border-sky-400/80' : 'border-white/20'
      }`}
    >
      <div className="absolute inset-x-4 h-px bg-white/10 pointer-events-none" />
      <div className="absolute inset-y-4 w-px bg-white/10 pointer-events-none" />
      <div className="w-11 h-11 rounded-full border border-white/12 pointer-events-none" />
      <div
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        className={`absolute w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 shadow-lg pointer-events-none ${
          knob.sprint
            ? 'bg-sky-400 border-sky-100'
            : 'bg-amber-400 border-amber-100'
        }`}
      />
    </div>
  );
}

export default function App() {
  const {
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
  } = useMineState();

  const [modal, setModal] = useState<ModalTab>(null);
  const [hudHidden, setHudHidden] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);
  const [jumpTrigger, setJumpTrigger] = useState(0);
  const [resetCameraTrigger, setResetCameraTrigger] = useState(0);
  const [swingTrigger, setSwingTrigger] = useState(0);
  const [lastHitUid, setLastHitUid] = useState<string | null>(null);
  const [floating, setFloating] = useState<FloatingFeedback[]>([]);
  const [visibleToast, setVisibleToast] = useState<typeof toast>(null);
  const [coinDelta, setCoinDelta] = useState<{ id: number; amount: number } | null>(null);
  const moveVectorRef = useRef({ x: 0, z: 0 });
  const floatIdRef = useRef(0);
  const prevCoinsRef = useRef(state.coins);
  const holdDigTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prev = prevCoinsRef.current;
    prevCoinsRef.current = state.coins;
    if (state.coins > prev) {
      const diff = state.coins - prev;
      const id = Date.now() + Math.random();
      setCoinDelta({ id, amount: diff });
      const t = window.setTimeout(() => {
        setCoinDelta((c) => (c?.id === id ? null : c));
      }, 1050);
      return () => clearTimeout(t);
    }
  }, [state.coins]);

  useEffect(() => {
    if (!toast) return;
    setVisibleToast(toast);
    const t = window.setTimeout(() => {
      setVisibleToast((c) => (c?.id === toast.id ? null : c));
    }, 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const spawnFloat = useCallback((x: number, y: number, text: string, color: string) => {
    const id = ++floatIdRef.current;
    setFloating((prev) => [
      ...prev.slice(-14),
      { id, x: x + (Math.random() - 0.5) * 34, y: y - 22, text, color },
    ]);
    window.setTimeout(() => {
      setFloating((prev) => prev.filter((item) => item.id !== id));
    }, 820);
  }, []);

  const handleBlockHit = useCallback(
    (uid: string, clientX: number, clientY: number) => {
      setTargetBlockUid(uid);
      const res = hitBlocksInternal(uid, false);
      if (res) {
        setLastHitUid(uid);
        setSwingTrigger((n) => n + 1);
        spawnFloat(clientX, clientY, res.label, res.color);
      }
    },
    [hitBlocksInternal, setTargetBlockUid, spawnFloat],
  );

  const handleBossHit = useCallback(
    (clientX: number, clientY: number) => {
      const res = hitBoss();
      if (res) {
        setLastHitUid(null);
        setSwingTrigger((n) => n + 1);
        spawnFloat(clientX, clientY, res.label, res.color);
      }
    },
    [hitBoss, spawnFloat],
  );

  const handleDigButton = useCallback(() => {
    if (activeBoss) {
      handleBossHit(window.innerWidth / 2, window.innerHeight * 0.45);
      return;
    }
    const blk = blocks.find((b) => b.uid === targetBlockUid) || blocks[0];
    if (blk) {
      handleBlockHit(blk.uid, window.innerWidth / 2, window.innerHeight * 0.5);
    }
  }, [activeBoss, blocks, targetBlockUid, handleBossHit, handleBlockHit]);

  const stopHoldDig = useCallback(() => {
    if (holdDigTimerRef.current !== null) {
      clearInterval(holdDigTimerRef.current);
      holdDigTimerRef.current = null;
    }
  }, []);

  const startHoldDig = useCallback(() => {
    handleDigButton();
    stopHoldDig();
    holdDigTimerRef.current = window.setInterval(() => {
      handleDigButton();
    }, 115);
  }, [handleDigButton, stopHoldDig]);

  useEffect(() => () => stopHoldDig(), [stopHoldDig]);

  const handleStandInteract = useCallback(
    (stand: StandType) => {
      if (stand === 'sell_pad') {
        sellAllOres();
      } else if (stand === 'pickaxe_stand') {
        setModal('shop');
      } else if (stand === 'backpack_stand') {
        setModal('backpacks');
      } else if (stand === 'upgrade_stand') {
        setModal('upgrades');
      } else if (stand === 'world_portal') {
        setModal('map');
      }
    },
    [sellAllOres],
  );

  // E or F mines target block/boss; Escape closes modal (Space is reserved for Jump!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if ((e.code === 'KeyE' || e.code === 'KeyF') && !modal) {
        e.preventDefault();
        handleDigButton();
      } else if (e.code === 'Escape' && modal) {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, handleDigButton]);

  const targetBlock = blocks.find((b) => b.uid === targetBlockUid) || blocks[0] || null;
  const targetOre = targetBlock ? ORE_MAP[targetBlock.oreId] : null;
  const targetBlockHpPct = targetBlock
    ? Math.max(0, Math.min(100, Math.round((targetBlock.hp / targetBlock.maxHp) * 100)))
    : 0;

  const bagPct = Math.min(100, Math.round((stats.backpackUsed / stats.backpackCapacity) * 100));
  const xpPct = Math.min(100, Math.round((state.xp / Math.max(1, stats.xpNeeded)) * 100));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080b12] select-none">
      {/* 3D Mine Viewport */}
      <div className="absolute inset-0 z-0">
        <MineWorldScene
          layerId={state.currentLayer}
          pickaxeId={state.equippedPickaxe}
          backpackId={state.equippedBackpack}
          blocks={blocks}
          activeBoss={activeBoss}
          equippedPets={stats.equippedPets}
          swingTrigger={swingTrigger}
          hitBlockUid={lastHitUid}
          meteorActive={timedEvent?.id === 'meteor_shower'}
          graphicsQuality={state.graphicsQuality}
          sprintActive={sprintActive}
          jumpTrigger={jumpTrigger}
          selectedBlockUid={targetBlockUid}
          resetCameraTrigger={resetCameraTrigger}
          onBlockInteract={handleBlockHit}
          onBossInteract={handleBossHit}
          onStandInteract={handleStandInteract}
          onSelectTargetBlock={setTargetBlockUid}
          moveVectorRef={moveVectorRef}
        />
      </div>

      {/* Floating Mining Feedback */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {floating.map((f) => (
          <div
            key={f.id}
            style={{ left: f.x, top: f.y, color: f.color }}
            className="fixed animate-float-tap font-display font-extrabold text-base sm:text-lg drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] whitespace-nowrap"
          >
            {f.text}
          </div>
        ))}
      </div>

      {/* Non-Overlapping Responsive Flex HUD Wrapper */}
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2 sm:p-3 gap-2">
        {/* Top Stack */}
        {!hudHidden ? (
          <div className="flex flex-col items-center gap-1.5 w-full">
            <header className="pointer-events-auto w-full flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-[#0b101b]/95 border border-white/12 shadow-lg">
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <span className="font-display font-extrabold text-sm sm:text-lg tracking-tight text-amber-400 whitespace-nowrap">
                  <span className="sm:hidden">DTR</span>
                  <span className="hidden sm:inline">DIG TO RICHES</span>
                </span>
                <div className="hidden md:flex flex-col text-[11px] leading-tight">
                  <span className="text-slate-200 font-semibold truncate">
                    {stats.layer.name} · x{stats.worldValueMult.toFixed(2)} ценность
                  </span>
                  <div className="flex items-center gap-1.5 text-slate-400 font-mono tabular-nums">
                    <span>Ур. {state.level}</span>
                    <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${xpPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Primary Currencies: Prominent Coins, Crystals, Backpack & Quick Sell */}
              <div className="flex items-center gap-2 sm:gap-3.5 text-xs sm:text-sm font-mono tabular-nums min-w-0">
                <div className="relative flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 font-extrabold whitespace-nowrap">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{formatNum(state.coins)}</span>
                  {coinDelta && (
                    <span
                      key={coinDelta.id}
                      className="animate-coin-delta absolute -bottom-4 left-1/2 -translate-x-1/2 text-[11px] font-bold text-amber-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap pointer-events-none"
                    >
                      +{formatNum(coinDelta.amount)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-cyan-300 font-bold whitespace-nowrap">
                  <Gem className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 shrink-0" />
                  <span>{state.crystals}</span>
                </div>
                <div
                  className={`hidden xs:flex sm:flex items-center gap-1 font-semibold whitespace-nowrap ${
                    bagPct >= 100 ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>
                    {stats.backpackUsed}/{stats.backpackCapacity}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    sellAllOres();
                  }}
                  disabled={stats.backpackUsed === 0}
                  className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    stats.backpackUsed > 0
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {stats.backpackOreValue > 0
                    ? `+${formatNum(stats.backpackOreValue)}`
                    : 'Продать'}
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setResetCameraTrigger((n) => n + 1);
                  }}
                  title="Вернуть камеру к игроку"
                  className="min-w-[38px] min-h-[38px] p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <LocateFixed className="w-4 h-4" />
                </button>
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleSound();
                  }}
                  title={state.soundEnabled ? 'Выключить звук' : 'Включить звук'}
                  className="hidden sm:flex min-w-[38px] min-h-[38px] p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 items-center justify-center cursor-pointer"
                >
                  {state.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                <button
                  onClick={() => setModal(modal === 'settings' ? null : 'settings')}
                  title="Настройки и графика"
                  className="min-w-[38px] min-h-[38px] p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Event + Combo + Block HP / Boss HP + Toast in clean flex flow */}
            <div className="flex flex-col items-center gap-1.5 w-[min(450px,95vw)]">
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs font-semibold">
                <span className="md:hidden px-2.5 py-0.5 rounded-lg bg-[#0b101b]/90 border border-white/10 text-slate-200">
                  {stats.layer.name} · {stats.backpackUsed}/{stats.backpackCapacity}
                </span>
                {stats.comboCount >= 2 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono tabular-nums">
                    Комбо {stats.comboCount} · x{stats.comboMult.toFixed(2)} доход
                  </span>
                )}
              </div>

              {timedEvent && (
                <div className="px-3 py-1 rounded-xl bg-[#0d1828]/95 border border-teal-400/50 text-[11px] sm:text-xs font-semibold text-teal-200 text-center">
                  {timedEvent.name} · {timedEvent.description}
                </div>
              )}

              {activeBoss ? (
                <div className="w-full p-2.5 rounded-xl bg-[#1f0d14]/95 border border-rose-500/60">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-200 mb-1">
                    <span>{activeBoss.name}</span>
                    <span className="font-mono tabular-nums">
                      {formatNum(activeBoss.hp)} / {formatNum(activeBoss.maxHp)} HP
                    </span>
                  </div>
                  <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all duration-100"
                      style={{ width: `${Math.round((activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                targetBlock && (
                  <div className="w-full px-3.5 py-2 rounded-xl bg-[#0b101b]/92 border border-white/12">
                    <div className="flex items-center justify-between text-xs mb-1 gap-2">
                      <span className="font-bold text-white truncate">
                        {targetBlock.isChest
                          ? 'Редкий Сундук'
                          : targetBlock.isSecretVault
                            ? `Тайная жила · ${targetOre?.name}`
                            : `${targetOre?.name || 'Блок'}${targetBlock.isRichVein ? ' ★' : ''}`}
                        {!targetBlock.isChest && targetOre && (
                          <span
                            className="ml-1.5 font-normal"
                            style={{ color: RARITY_INFO[targetOre.rarity].color }}
                          >
                            ({RARITY_INFO[targetOre.rarity].label})
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300 shrink-0">
                        {formatNum(targetBlock.hp)} / {formatNum(targetBlock.maxHp)} HP
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-100"
                        style={{ width: `${targetBlockHpPct}%` }}
                      />
                    </div>
                  </div>
                )
              )}

              {visibleToast && (
                <div
                  className={`px-4 py-1.5 rounded-xl border text-xs font-semibold shadow-xl text-center max-w-full truncate ${
                    visibleToast.tone === 'rose'
                      ? 'bg-[#251018]/95 border-rose-500/50 text-rose-200'
                      : visibleToast.tone === 'teal'
                        ? 'bg-[#0c2224]/95 border-teal-400/50 text-teal-200'
                        : 'bg-[#1c1608]/95 border-amber-400/60 text-amber-200'
                  }`}
                >
                  {visibleToast.text}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center justify-between w-full">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0b101b]/95 border border-amber-400/40 text-amber-300 font-mono text-sm font-extrabold tabular-nums">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{formatNum(state.coins)}</span>
            </div>
            <button
              onClick={() => setResetCameraTrigger((n) => n + 1)}
              className="p-2 rounded-xl bg-[#0b101b]/95 border border-white/15 text-slate-200 cursor-pointer"
              title="Вернуть камеру"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Center Open 3D Canvas Space */}
        <div className="flex-1" />

        {/* Bottom Stack: Controls Row + Menu Dock */}
        <div className="flex flex-col items-center gap-2 w-full">
          {!modal && !hudHidden && (
            <div className="w-full flex items-end justify-between gap-2 px-1 sm:px-2">
              <VirtualJoystick moveVectorRef={moveVectorRef} />

              <div className="pointer-events-auto flex flex-col items-end gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setSprintActive((v) => !v);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      sprintActive
                        ? 'bg-sky-400 border-sky-300 text-slate-950'
                        : 'bg-[#0b101b]/92 border-white/15 text-slate-200'
                    }`}
                  >
                    <Wind className="w-4 h-4" /> Бег
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setJumpTrigger((n) => n + 1);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0b101b]/92 border border-white/15 text-xs font-bold text-slate-200 active:bg-amber-400 active:text-slate-950 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpFromLine className="w-4 h-4" /> Прыжок
                  </button>
                </div>

                <button
                  onPointerDown={(e) => {
                    e.currentTarget.blur();
                    startHoldDig();
                  }}
                  onPointerUp={stopHoldDig}
                  onPointerCancel={stopHoldDig}
                  onPointerLeave={stopHoldDig}
                  className={`min-h-[54px] px-5 sm:px-7 py-3 rounded-2xl font-display font-extrabold text-sm sm:text-base tracking-wide border-b-4 shadow-[0_8px_24px_rgba(245,158,11,0.35)] active:translate-y-0.5 flex items-center gap-2 whitespace-nowrap touch-none select-none cursor-pointer ${
                    stats.isBackpackFull
                      ? 'bg-rose-500 hover:bg-rose-400 border-rose-700 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950'
                  }`}
                >
                  <Pickaxe className="w-5 h-5" />
                  {stats.isBackpackFull
                    ? 'РЮКЗАК ПОЛОН!'
                    : `КОПАТЬ! (${formatNum(stats.damage)})`}
                </button>

                <div className="hidden sm:block text-[11px] text-slate-200 bg-black/60 px-2.5 py-0.5 rounded-md font-mono tabular-nums whitespace-nowrap">
                  WASD · Shift бег · Пробел прыжок · E/Клик копать · Авто {stats.autoHitsPerSec.toFixed(1)}/с
                </div>
              </div>
            </div>
          )}

          {/* HUD Collapse & Unified Bottom Dock */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 max-w-full">
            <button
              onClick={() => setHudHidden((v) => !v)}
              className="px-3 py-1 rounded-lg bg-[#0b101b]/92 border border-white/12 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {hudHidden ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Показать меню
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Скрыть HUD
                </>
              )}
            </button>

            {!hudHidden && (
              <nav className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0b101b]/95 border border-white/12 shadow-xl overflow-x-auto max-w-full">
                <button
                  onClick={() => setModal(modal === 'inventory' ? null : 'inventory')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'inventory'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Package className="w-4 h-4" /> Инвентарь
                </button>
                <button
                  onClick={() => setModal(modal === 'shop' ? null : 'shop')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'shop'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Pickaxe className="w-4 h-4" /> Кирки
                </button>
                <button
                  onClick={() => setModal(modal === 'backpacks' ? null : 'backpacks')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'backpacks'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Backpack className="w-4 h-4" /> Рюкзаки
                </button>
                <button
                  onClick={() => setModal(modal === 'upgrades' ? null : 'upgrades')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'upgrades'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" /> Улучшения
                </button>
                <button
                  onClick={() => setModal(modal === 'pets' ? null : 'pets')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'pets'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Egg className="w-4 h-4" /> Питомцы ({stats.equippedPets.length}/3)
                </button>
                <button
                  onClick={() => setModal(modal === 'map' ? null : 'map')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'map'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-sky-500/25 border border-sky-400/50 hover:bg-sky-500/40 text-sky-200'
                  }`}
                >
                  <Map className="w-4 h-4" /> Портал ({MINE_LAYERS.length})
                </button>
                <button
                  onClick={() => setModal(modal === 'achievements' ? null : 'achievements')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'achievements'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Award className="w-4 h-4" /> Достижения
                  {stats.readyAchievementsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[10px] font-mono">
                      {stats.readyAchievementsCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setModal(modal === 'daily' ? null : 'daily')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'daily'
                      ? 'bg-amber-500 text-slate-950'
                      : !state.claimedDailyToday
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                        : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <Trophy className="w-4 h-4" /> Награды и Топ
                </button>
                <button
                  onClick={() => setModal(modal === 'rebirth' ? null : 'rebirth')}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    modal === 'rebirth'
                      ? 'bg-cyan-400 text-slate-950'
                      : stats.canRebirth
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                        : 'bg-white/8 hover:bg-white/15 text-white'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" /> Rebirth
                </button>
                <button
                  onClick={summonBoss}
                  disabled={!!activeBoss}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    activeBoss
                      ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                      : 'bg-rose-500/85 hover:bg-rose-500 text-white'
                  }`}
                >
                  <Sparkles className="w-4 h-4" /> {activeBoss ? 'Бой с Боссом' : 'Босс'}
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>

      {/* Responsive Modal / Mobile Bottom Sheet */}
      {modal && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/75"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-3xl h-[85dvh] sm:h-[82vh] max-h-[720px] rounded-t-3xl sm:rounded-2xl bg-[#0d121d] border-t sm:border border-white/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10">
              <h2 className="font-display font-bold text-base sm:text-lg text-white truncate">
                {modal === 'inventory' && 'Инвентарь и продажа руды'}
                {modal === 'shop' && 'Магазин кирок (22 кирки)'}
                {modal === 'backpacks' && 'Магазин и прокачка рюкзаков'}
                {modal === 'upgrades' && 'Прокачка оборудования'}
                {modal === 'pets' && 'Яйца, Питомцы и Торговля'}
                {modal === 'map' && `Портал миров (${MINE_LAYERS.length}) · Боссы и Тайны`}
                {modal === 'achievements' && 'Достижения шахтёра'}
                {modal === 'daily' && 'Ежедневные подарки и Таблица рекордов'}
                {modal === 'rebirth' && 'Система Rebirth'}
                {modal === 'settings' && 'Настройки и Графика'}
              </h2>
              <button
                onClick={() => setModal(null)}
                className="min-w-[40px] min-h-[40px] p-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex-1 min-h-0 flex flex-col">
              {modal === 'inventory' && (
                <InventoryPanel
                  state={state}
                  profitMult={stats.profitMult}
                  backpackUsed={stats.backpackUsed}
                  backpackCapacity={stats.backpackCapacity}
                  onSellAll={sellAllOres}
                />
              )}
              {modal === 'shop' && (
                <PickaxeShopPanel state={state} onBuyOrEquip={buyOrEquipPickaxe} />
              )}
              {modal === 'backpacks' && (
                <BackpackShopPanel
                  state={state}
                  backpackUsed={stats.backpackUsed}
                  backpackCapacity={stats.backpackCapacity}
                  onBuyOrEquip={buyOrEquipBackpack}
                  onBuyBackpackUpgrade={buyUpgrade}
                />
              )}
              {modal === 'upgrades' && (
                <UpgradesPanel state={state} onBuyUpgrade={buyUpgrade} />
              )}
              {modal === 'pets' && (
                <MinePetsPanel
                  state={state}
                  luckMult={stats.luckMult}
                  tradeOffers={tradeOffers}
                  onHatch={hatchEgg}
                  onToggleEquip={toggleEquipPet}
                  onUpgradePet={upgradePet}
                  onMergePets={mergePets}
                  onExecuteTrade={executeTrade}
                  onRefreshTrades={refreshTrades}
                />
              )}
              {modal === 'map' && (
                <MineMapPanel
                  state={state}
                  hasActiveBoss={!!activeBoss}
                  onSelectOrUnlockLayer={selectOrUnlockLayer}
                  onSummonBoss={summonBoss}
                  onSpawnSecretRoom={spawnSecretRoom}
                />
              )}
              {modal === 'achievements' && (
                <AchievementsPanel
                  state={state}
                  onClaimAchievement={claimAchievement}
                />
              )}
              {modal === 'daily' && (
                <DailyAndLeaderboardPanel
                  state={state}
                  onClaimDaily={claimDailyReward}
                />
              )}
              {modal === 'rebirth' && (
                <MineRebirthPanel
                  state={state}
                  rebirthCost={stats.rebirthCost}
                  canRebirth={stats.canRebirth}
                  rebirthCrystals={stats.rebirthCrystals}
                  onRebirth={performRebirth}
                  onBuyRebirthUpgrade={buyRebirthUpgrade}
                />
              )}
              {modal === 'settings' && (
                <SettingsPanel
                  state={state}
                  onChangeGraphics={setGraphicsQuality}
                  onToggleSound={toggleSound}
                  onChangeName={setPlayerName}
                  onResetSave={resetSave}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
