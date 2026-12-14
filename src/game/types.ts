export type LayerId =
  | 'stone_mine'
  | 'coal_mine'
  | 'copper_mine'
  | 'iron_mine'
  | 'gold_mine'
  | 'ice_mine'
  | 'sapphire_mine'
  | 'emerald_mine'
  | 'ruby_mine'
  | 'fire_mine'
  | 'diamond_mine'
  | 'amethyst_mine'
  | 'crystal_mine'
  | 'space_mine'
  | 'void_mine';

export type WorldId = LayerId;

export type OreRarity =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythical'
  | 'Secret';

export type PetTier = 'Normal' | 'Golden' | 'Divine';

export type PickaxeId = string;
export type BackpackId = string;

export type PickaxeAbilityType =
  | 'none'
  | 'double_ore'
  | 'instant_break'
  | 'gold_bonus'
  | 'luck_boost'
  | 'explosive'
  | 'fire_burn'
  | 'laser_hard'
  | 'crystal_luck'
  | 'divine_all';

export type PickaxeHeadStyle =
  | 'classic'
  | 'double'
  | 'hammer'
  | 'crystal'
  | 'plasma'
  | 'explosive'
  | 'crown';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type StandType =
  | 'sell_pad'
  | 'pickaxe_stand'
  | 'backpack_stand'
  | 'upgrade_stand'
  | 'world_portal';

export interface MineLayer {
  id: LayerId;
  index: number;
  depthMeters: number;
  name: string;
  description: string;
  signatureOreId: string;
  secondaryOreId?: string;
  unlockCost: number;
  baseBlockHp: number;
  stoneColor: string;
  secondaryColor: string;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  waterOrLava: 'water' | 'lava' | 'none';
  hasCrystals: boolean;
  textureStyle: 'stone' | 'coal' | 'gold' | 'ice' | 'lava' | 'crystal' | 'space';
  eggId: string;
  bossName: string;
  bossHp: number;
  bossRewardCoins: number;
  bossRewardCrystals: number;
}

export interface OreDef {
  id: string;
  name: string;
  rarity: OreRarity;
  value: number;
  crystalChance: number;
  color: string;
  emissive: string;
  minLayerIdx: number;
  maxLayerIdx: number;
  weight: number;
}

export interface PickaxeDef {
  id: PickaxeId;
  tier: number;
  name: string;
  costCoins: number;
  costCrystals: number;
  damage: number;
  speed: number; // swings per second
  abilityType: PickaxeAbilityType;
  abilityPower: number;
  effectName: string;
  effectDesc: string;
  headColor: string;
  handleColor: string;
  glowColor: string;
  headStyle: PickaxeHeadStyle;
}

export interface BackpackDef {
  id: BackpackId;
  tier: number;
  name: string;
  capacity: number;
  costCoins: number;
  costCrystals: number;
  color: string;
  description: string;
}

export interface UpgradeDef {
  id: 'damage' | 'speed' | 'backpack' | 'luck' | 'reward' | 'auto';
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  effectLabel: (level: number) => string;
}

export interface EggDef {
  id: string;
  worldId: LayerId;
  name: string;
  costCoins: number;
  costCrystals: number;
  color: string;
  accent: string;
  minDepth: number;
}

export interface PetTemplate {
  id: string;
  eggId: string;
  name: string;
  rarity: OreRarity;
  profitMult: number;
  luckBonus: number;
  speedBonus: number;
  weight: number;
  bodyColor: string;
  accentColor: string;
  shape: 'mole' | 'bat' | 'golem' | 'drake' | 'spirit' | 'void';
}

export interface OwnedPet {
  uid: string;
  templateId: string;
  level: number;
  tier: PetTier;
}

export interface TradeOffer {
  id: string;
  traderName: string;
  wantRarity: OreRarity;
  wantCount: number;
  wantCoins: number;
  offerTemplateId: string;
  offerTier: PetTier;
  bonusCrystals: number;
}

export interface RebirthUpgradeDef {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
}

export interface MineBlock {
  uid: string;
  row: number;
  col: number;
  depthStep: number;
  oreId: string;
  hp: number;
  maxHp: number;
  isChest?: boolean;
  isRichVein?: boolean;
  isSecretVault?: boolean;
}

export interface ActiveBoss {
  name: string;
  layerId: LayerId;
  hp: number;
  maxHp: number;
  rewardCoins: number;
  rewardCrystals: number;
}

export interface TimedEvent {
  id: 'meteor_shower' | 'gold_rush' | 'secret_vein' | 'crystal_storm' | 'cave_blessing';
  name: string;
  description: string;
  coinMult: number;
  speedMult: number;
  luckMult: number;
  endsAt: number;
}

export interface FloatingFeedback {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  metric:
    | 'blocksMined'
    | 'totalCoinsEarned'
    | 'depthMeters'
    | 'bossesDefeated'
    | 'chestsOpened'
    | 'petsOwned'
    | 'pickaxesOwned'
    | 'rebirths'
    | 'level';
  target: number;
  rewardCoins: number;
  rewardCrystals: number;
}

export interface DailyRewardDef {
  day: number;
  label: string;
  coins: number;
  crystals: number;
  bonusPetId?: string;
}

export interface GameState {
  playerName: string;
  level: number;
  xp: number;
  coins: number;
  totalCoinsEarned: number;
  crystals: number;
  depthMeters: number;
  blocksMined: number;
  bossesDefeated: number;
  chestsOpened: number;
  secretRoomsFound: number;
  currentLayer: LayerId;
  unlockedLayers: LayerId[];
  equippedPickaxe: PickaxeId;
  ownedPickaxes: PickaxeId[];
  equippedBackpack: BackpackId;
  ownedBackpacks: BackpackId[];
  upgrades: Record<string, number>;
  rebirths: number;
  rebirthUpgrades: Record<string, number>;
  inventory: Record<string, number>; // oreId -> count
  pets: OwnedPet[];
  equippedPetUids: string[];
  claimedAchievements: string[];
  loginStreak: number;
  lastLoginDate: string;
  claimedDailyToday: boolean;
  graphicsQuality: GraphicsQuality;
  soundEnabled: boolean;
  lastSavedAt: number;
}
