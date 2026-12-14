import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { formatNum, PET_MAP, RARITY_INFO } from '../game/mineData';
import { EggDef, OwnedPet, PetTemplate } from '../game/types';
import { Check, Egg, Sparkles } from 'lucide-react';

type HatchPhase = 'wobble' | 'crack' | 'revealed';

export function PetIllustration({
  template,
  size = 112,
}: {
  template: PetTemplate;
  size?: number;
}) {
  const { bodyColor, accentColor, shape } = template;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="60" cy="102" rx="34" ry="8" fill="rgba(0,0,0,0.45)" />

      {shape === 'bat' && (
        <g>
          {/* Wings */}
          <path
            d="M54 58 C34 38, 12 42, 8 64 C20 64, 28 70, 34 78 C42 70, 48 68, 54 68 Z"
            fill={accentColor}
            stroke="#0f172a"
            strokeWidth="3"
          />
          <path
            d="M66 58 C86 38, 108 42, 112 64 C100 64, 92 70, 86 78 C78 70, 72 68, 66 68 Z"
            fill={accentColor}
            stroke="#0f172a"
            strokeWidth="3"
          />
          {/* Ears */}
          <polygon points="44,36 38,16 54,28" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          <polygon points="76,36 82,16 66,28" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          {/* Body */}
          <circle cx="60" cy="58" r="24" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          {/* Eyes & fangs */}
          <circle cx="50" cy="54" r="4.5" fill="#ffffff" />
          <circle cx="70" cy="54" r="4.5" fill="#ffffff" />
          <circle cx="51" cy="54" r="2.2" fill="#0f172a" />
          <circle cx="69" cy="54" r="2.2" fill="#0f172a" />
          <polygon points="53,66 56,73 59,66" fill="#ffffff" />
          <polygon points="61,66 64,73 67,66" fill="#ffffff" />
        </g>
      )}

      {shape === 'golem' && (
        <g>
          {/* Heavy Shoulders / Arms */}
          <rect x="18" y="48" width="18" height="36" rx="5" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          <rect x="84" y="48" width="18" height="36" rx="5" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          {/* Main Rock Torso */}
          <rect x="30" y="34" width="60" height="58" rx="12" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          {/* Crystal Core */}
          <polygon points="60,52 72,66 60,80 48,66" fill={accentColor} stroke="#0f172a" strokeWidth="2.5" />
          {/* Brow & Glowing Eyes */}
          <rect x="38" y="40" width="44" height="8" rx="3" fill="#0f172a" opacity="0.35" />
          <rect x="44" y="44" width="10" height="6" rx="2" fill={accentColor} />
          <rect x="66" y="44" width="10" height="6" rx="2" fill={accentColor} />
        </g>
      )}

      {shape === 'drake' && (
        <g>
          {/* Horns */}
          <polygon points="44,32 32,12 52,24" fill={accentColor} stroke="#0f172a" strokeWidth="3" />
          <polygon points="76,32 88,12 68,24" fill={accentColor} stroke="#0f172a" strokeWidth="3" />
          {/* Wing hints */}
          <polygon points="32,56 12,40 22,74" fill={accentColor} stroke="#0f172a" strokeWidth="3" />
          <polygon points="88,56 108,40 98,74" fill={accentColor} stroke="#0f172a" strokeWidth="3" />
          {/* Dragon Head/Body */}
          <rect x="33" y="28" width="54" height="62" rx="16" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          <rect x="42" y="58" width="36" height="24" rx="10" fill={accentColor} opacity="0.88" />
          {/* Fierce Eyes */}
          <circle cx="48" cy="46" r="5" fill="#fef08a" stroke="#0f172a" strokeWidth="2" />
          <circle cx="72" cy="46" r="5" fill="#fef08a" stroke="#0f172a" strokeWidth="2" />
          <circle cx="49" cy="46" r="2.2" fill="#0f172a" />
          <circle cx="71" cy="46" r="2.2" fill="#0f172a" />
        </g>
      )}

      {(shape === 'spirit' || shape === 'void') && (
        <g>
          {/* Orbiting Ring */}
          <ellipse
            cx="60"
            cy="60"
            rx="44"
            ry="15"
            transform="rotate(-18 60 60)"
            stroke={accentColor}
            strokeWidth="5"
            fill="none"
            opacity="0.9"
          />
          {/* Crystal Spirit Body */}
          <polygon
            points="60,16 90,54 60,96 30,54"
            fill={bodyColor}
            stroke={accentColor}
            strokeWidth="3.5"
          />
          <polygon points="60,26 78,54 60,82 42,54" fill={accentColor} opacity="0.28" />
          {/* Luminous Eyes */}
          <ellipse cx="49" cy="52" rx="5" ry="6.5" fill="#ffffff" />
          <ellipse cx="71" cy="52" rx="5" ry="6.5" fill="#ffffff" />
          <circle cx="50" cy="52" r="2.5" fill="#0f172a" />
          <circle cx="70" cy="52" r="2.5" fill="#0f172a" />
        </g>
      )}

      {shape === 'mole' && (
        <g>
          {/* Miner Helmet on Mole */}
          <circle cx="60" cy="58" r="28" fill={bodyColor} stroke="#0f172a" strokeWidth="3" />
          <path d="M34 46 C34 26, 86 26, 86 46 Z" fill={accentColor} stroke="#0f172a" strokeWidth="3" />
          <rect x="30" y="43" width="60" height="7" rx="3.5" fill={accentColor} stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="60" cy="31" r="6" fill="#fef08a" stroke="#0f172a" strokeWidth="2.5" />
          {/* Eyes & Snout */}
          <circle cx="48" cy="58" r="4.5" fill="#ffffff" />
          <circle cx="72" cy="58" r="4.5" fill="#ffffff" />
          <circle cx="49" cy="58" r="2.3" fill="#0f172a" />
          <circle cx="71" cy="58" r="2.3" fill="#0f172a" />
          <ellipse cx="60" cy="69" rx="11" ry="7.5" fill="#fca5a5" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="56" cy="68" r="1.8" fill="#0f172a" />
          <circle cx="64" cy="68" r="1.8" fill="#0f172a" />
        </g>
      )}
    </svg>
  );
}

export function EggHatchOverlay({
  egg,
  pet,
  wasAutoEquipped,
  canOpenAnother,
  onClose,
  onOpenAnother,
}: {
  egg: EggDef;
  pet: OwnedPet;
  wasAutoEquipped: boolean;
  canOpenAnother: boolean;
  onClose: () => void;
  onOpenAnother: () => void;
}) {
  const [phase, setPhase] = useState<HatchPhase>('wobble');
  const [crackStep, setCrackStep] = useState(0);

  const tpl = PET_MAP[pet.templateId];
  const rInfo = tpl ? RARITY_INFO[tpl.rarity] : RARITY_INFO['Common'];
  const isHighRarity =
    tpl &&
    (tpl.rarity === 'Epic' ||
      tpl.rarity === 'Legendary' ||
      tpl.rarity === 'Mythical' ||
      tpl.rarity === 'Secret');

  // Particle burst angles (computed deterministically per hatch)
  const sparkAngles = useMemo(
    () => Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2 + (i % 2) * 0.14),
    [],
  );

  useEffect(() => {
    setPhase('wobble');
    setCrackStep(0);
    soundEngine.playEggTick(0);

    const t1 = window.setTimeout(() => {
      setCrackStep(1);
      soundEngine.playEggTick(1);
    }, 260);
    const t2 = window.setTimeout(() => {
      setCrackStep(2);
      soundEngine.playEggTick(2);
    }, 540);
    const t3 = window.setTimeout(() => {
      setPhase('crack');
      soundEngine.playEggHatch(!!isHighRarity);
    }, 820);
    const t4 = window.setTimeout(() => {
      setPhase('revealed');
    }, 1300);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [pet.uid, isHighRarity]);

  const handleStageTap = () => {
    if (phase !== 'revealed') {
      soundEngine.playEggHatch(!!isHighRarity);
      setPhase('revealed');
    }
  };

  if (!tpl) return null;

  return (
    <AnimatePresence>
      <motion.div
        key={pet.uid}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleStageTap}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 select-none"
      >
        <div
          onClick={(e) => {
            if (phase === 'revealed') e.stopPropagation();
          }}
          className="relative w-full max-w-md rounded-3xl bg-[#0d1320] border border-white/15 p-6 sm:p-8 flex flex-col items-center text-center overflow-hidden shadow-2xl"
        >
          {/* Radial rarity glow */}
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full opacity-25"
            style={{
              background: `radial-gradient(circle, ${phase === 'revealed' || phase === 'crack' ? rInfo.color : egg.accent} 0%, transparent 70%)`,
            }}
          />

          {/* Egg / Crack / Reveal Visual Centerpiece */}
          <div className="relative h-56 w-full flex items-center justify-center">
            {phase === 'wobble' && (
              <div className="relative flex flex-col items-center">
                <div className="animate-egg-wobble relative">
                  <svg
                    width="148"
                    height="176"
                    viewBox="0 0 148 176"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="drop-shadow-[0_14px_28px_rgba(0,0,0,0.75)]"
                  >
                    <defs>
                      <radialGradient id={`eggGrad_${egg.id}`} cx="38%" cy="30%" r="70%">
                        <stop offset="0%" stopColor={egg.accent} stopOpacity="0.95" />
                        <stop offset="55%" stopColor={egg.color} />
                        <stop offset="100%" stopColor="#090d16" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M74 10 C106 10, 134 62, 134 108 C134 146, 108 166, 74 166 C40 166, 14 146, 14 108 C14 62, 42 10, 74 10 Z"
                      fill={`url(#eggGrad_${egg.id})`}
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="3"
                    />
                    {/* Egg Pattern Spots */}
                    <ellipse cx="48" cy="68" rx="11" ry="15" fill={egg.accent} opacity="0.45" />
                    <ellipse cx="98" cy="96" rx="13" ry="10" fill={egg.accent} opacity="0.38" />
                    <circle cx="56" cy="128" r="8" fill={egg.accent} opacity="0.32" />

                    {/* Progressive Cracks */}
                    {crackStep >= 1 && (
                      <path
                        d="M74 44 L62 66 L78 82 L66 102"
                        stroke="#ffffff"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {crackStep >= 2 && (
                      <>
                        <path
                          d="M78 82 L102 92 L114 78"
                          stroke={rInfo.color}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M62 66 L38 74 L28 92"
                          stroke={rInfo.color}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </>
                    )}
                  </svg>
                </div>
                <div className="mt-3 w-28 h-3 rounded-full bg-black/60" />
              </div>
            )}

            {phase === 'crack' && (
              <div className="relative flex items-center justify-center w-full h-full">
                {/* Expanding Flash Ring */}
                <motion.div
                  initial={{ scale: 0.3, opacity: 1 }}
                  animate={{ scale: 2.3, opacity: 0 }}
                  transition={{ duration: 0.48, ease: 'easeOut' }}
                  className="absolute w-32 h-32 rounded-full border-4"
                  style={{ borderColor: rInfo.color }}
                />

                {/* Radial Shatter Shards */}
                {sparkAngles.map((ang, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    animate={{
                      x: Math.cos(ang) * (82 + (idx % 3) * 20),
                      y: Math.sin(ang) * (82 + (idx % 3) * 20),
                      scale: 0.2,
                      opacity: 0,
                    }}
                    transition={{ duration: 0.48, ease: 'easeOut' }}
                    className="absolute w-3 h-3 rounded-sm"
                    style={{
                      backgroundColor: idx % 2 === 0 ? rInfo.color : egg.accent,
                    }}
                  />
                ))}

                {/* Splitting Top & Bottom Shell Halves */}
                <motion.div
                  initial={{ y: 0, rotate: 0, opacity: 1 }}
                  animate={{ y: -62, x: -24, rotate: -28, opacity: 0 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="absolute"
                >
                  <svg width="120" height="80" viewBox="0 0 148 92" fill="none">
                    <path
                      d="M14 90 C18 52, 44 10, 74 10 C104 10, 130 52, 134 90 L102 74 L74 88 L46 72 Z"
                      fill={egg.color}
                      stroke={rInfo.color}
                      strokeWidth="3"
                    />
                  </svg>
                </motion.div>
                <motion.div
                  initial={{ y: 12, rotate: 0, opacity: 1 }}
                  animate={{ y: 58, x: 22, rotate: 24, opacity: 0 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="absolute"
                >
                  <svg width="120" height="80" viewBox="0 84 148 92" fill="none">
                    <path
                      d="M14 104 L46 88 L74 104 L102 88 L134 104 C134 144, 108 166, 74 166 C40 166, 14 144, 14 104 Z"
                      fill={egg.color}
                      stroke={rInfo.color}
                      strokeWidth="3"
                    />
                  </svg>
                </motion.div>
              </div>
            )}

            {phase === 'revealed' && (
              <div className="relative flex items-center justify-center w-full h-full">
                {/* Rotating Sunburst Rays */}
                <svg
                  width="220"
                  height="220"
                  viewBox="0 0 220 220"
                  className="animate-slow-rays absolute opacity-35 pointer-events-none"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <polygon
                      key={i}
                      points="110,110 98,6 122,6"
                      fill={rInfo.color}
                      transform={`rotate(${i * 30} 110 110)`}
                    />
                  ))}
                </svg>

                {/* Pet Portrait */}
                <div className="animate-pet-reveal relative z-10 flex flex-col items-center">
                  <div
                    className="p-3 rounded-full border-2 bg-[#0a0f1a]/90"
                    style={{ borderColor: rInfo.color }}
                  >
                    <PetIllustration template={tpl} size={116} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Caption & Revealed Pet Stats */}
          {phase !== 'revealed' ? (
            <div className="mt-2 space-y-1.5">
              <div className="text-base font-display font-extrabold text-white">
                Открывается {egg.name}...
              </div>
              <div className="text-xs text-slate-400">
                Нажмите в любом месте, чтобы пропустить анимацию
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="w-full space-y-4 mt-1 relative z-10"
            >
              <div>
                <div
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: rInfo.color }}
                >
                  {rInfo.label} питомец
                </div>
                <h3 className="text-2xl font-display font-extrabold text-white mt-0.5">
                  {tpl.name}
                </h3>
                <div className="text-xs text-slate-300 font-mono tabular-nums mt-1.5">
                  x{tpl.profitMult} прибыли · +{Math.round(tpl.luckBonus * 100)}% удачи · +
                  {Math.round(tpl.speedBonus * 100)}% скорости
                </div>
                <div className="text-xs text-emerald-300 mt-2 flex items-center justify-center gap-1.5 font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {wasAutoEquipped
                    ? 'Автоматически экипирован в активный слот!'
                    : 'Добавлен в вашу коллекцию питомцев'}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                {canOpenAnother && (
                  <button
                    onClick={onOpenAnother}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Egg className="w-4 h-4 text-amber-300" />
                    Открыть ещё ({egg.costCrystals > 0 ? `${formatNum(egg.costCoins)} м. + ${egg.costCrystals} кр.` : `${formatNum(egg.costCoins)} м.`})
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Забрать
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
