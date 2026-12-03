import {
  Cpu,
  HardDrive,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Mouse,
  Package,
  Server,
  Smartphone,
  Speaker,
  Watch,
  Webcam,
  Wifi
} from 'lucide-angular';

export type IconData = typeof Package;

export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const created = Date.parse(isoDate);
  if (Number.isNaN(created)) {
    return isoDate;
  }
  const diffSec = Math.max(0, Math.floor((nowMs - created) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(created).toLocaleDateString();
}

export interface FriendlyFailureInfo {
  friendly: string;
  technical: string | null;
  failedStep: 'placed' | 'reserved' | 'confirmed';
}

export function mapFailureReason(raw: string | null | undefined): FriendlyFailureInfo {
  const trimmed = raw?.trim() || null;
  if (!trimmed) {
    return {
      friendly: 'Order could not be confirmed.',
      technical: null,
      failedStep: 'reserved'
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes('insufficient stock') && (lower.includes('available: 0') || lower.includes('available:0'))) {
    return {
      friendly: 'Sorry, this item is out of stock.',
      technical: trimmed,
      failedStep: 'reserved'
    };
  }
  if (lower.includes('insufficient stock')) {
    return {
      friendly: 'Not enough units in stock to fulfill the requested quantity.',
      technical: trimmed,
      failedStep: 'reserved'
    };
  }
  if (lower.includes('inventory not found')) {
    return {
      friendly: "This product isn't available right now.",
      technical: trimmed,
      failedStep: 'reserved'
    };
  }
  if (lower.includes('timeout') || lower.includes('unavailable') || lower.includes('service')) {
    return {
      friendly: 'Inventory verification timed out. Please try placing the order again.',
      technical: trimmed,
      failedStep: 'confirmed'
    };
  }

  return {
    friendly: 'We could not reserve inventory for this order.',
    technical: trimmed,
    failedStep: 'reserved'
  };
}

export interface ProductVisualMeta {
  icon: IconData;
  category: string;
  bgGradient: string;
  iconColor: string;
}

const VISUAL_PALETTES = [
  { bgGradient: 'linear-gradient(135deg, #E8F3F2 0%, #D5E8E6 100%)', iconColor: '#0F5E59' },
  { bgGradient: 'linear-gradient(135deg, #F5EFE4 0%, #EAE0CE 100%)', iconColor: '#7C5318' },
  { bgGradient: 'linear-gradient(135deg, #EAEFEA 0%, #D8E2D9 100%)', iconColor: '#2B5B3F' },
  { bgGradient: 'linear-gradient(135deg, #EDF1F4 0%, #DCE4EB 100%)', iconColor: '#284B63' },
  { bgGradient: 'linear-gradient(135deg, #F3ECE8 0%, #E7DCD5 100%)', iconColor: '#7A3E2D' }
];

export function getProductVisual(sku: string, name: string): ProductVisualMeta {
  const haystack = `${sku} ${name}`.toLowerCase();

  let icon: IconData = Package;
  let category = 'Hardware';

  if (haystack.includes('laptop') || haystack.includes('workstation') || haystack.includes('macbook') || haystack.includes('notebook')) {
    icon = Laptop;
    category = 'Workstation';
  } else if (haystack.includes('monitor') || haystack.includes('display') || haystack.includes('screen')) {
    icon = Monitor;
    category = 'Display';
  } else if (haystack.includes('key') || haystack.includes('mech')) {
    icon = Keyboard;
    category = 'Peripherals';
  } else if (haystack.includes('mouse') || haystack.includes('trackpad')) {
    icon = Mouse;
    category = 'Peripherals';
  } else if (haystack.includes('head') || haystack.includes('ear') || haystack.includes('audio')) {
    icon = Headphones;
    category = 'Audio';
  } else if (haystack.includes('speaker') || haystack.includes('sound')) {
    icon = Speaker;
    category = 'Audio';
  } else if (haystack.includes('phone') || haystack.includes('mobile')) {
    icon = Smartphone;
    category = 'Mobile';
  } else if (haystack.includes('watch') || haystack.includes('wear')) {
    icon = Watch;
    category = 'Wearables';
  } else if (haystack.includes('cam') || haystack.includes('video')) {
    icon = Webcam;
    category = 'Video';
  } else if (haystack.includes('ssd') || haystack.includes('drive') || haystack.includes('disk') || haystack.includes('storage')) {
    icon = HardDrive;
    category = 'Storage';
  } else if (haystack.includes('cpu') || haystack.includes('gpu') || haystack.includes('chip') || haystack.includes('ram')) {
    icon = Cpu;
    category = 'Components';
  } else if (haystack.includes('server') || haystack.includes('rack') || haystack.includes('nas')) {
    icon = Server;
    category = 'Infrastructure';
  } else if (haystack.includes('router') || haystack.includes('wifi') || haystack.includes('mesh') || haystack.includes('dock')) {
    icon = Wifi;
    category = 'Networking';
  }

  let hash = 0;
  for (let i = 0; i < sku.length; i++) {
    hash = (hash * 31 + sku.charCodeAt(i)) >>> 0;
  }
  const palette = VISUAL_PALETTES[hash % VISUAL_PALETTES.length];

  return {
    icon,
    category,
    ...palette
  };
}
