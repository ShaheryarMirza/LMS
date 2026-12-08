export interface DeviceInfo {
  deviceHash: string;
  deviceName: string;
  deviceType: 'DESKTOP' | 'MOBILE';
}

export function isElectronEnvironment(userAgent: string): boolean {
  if (typeof window !== 'undefined' && (window as any).isElectron) return true;
  if (userAgent.includes('VMAFINTAX-Desktop-Client')) return true;
  if (userAgent.includes('Electron')) return true;
  return false;
}

export function isNativeContainer(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return isElectronEnvironment(userAgent);
}

function getBrowserName(userAgent: string): string {
  if (userAgent.includes('VMAFINTAX-Desktop-Client')) return 'VMAFINTAX Desktop Client';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Edg')) return 'Edge';
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Safari')) return 'Safari';
  if (userAgent.includes('Opera') || userAgent.includes('OPR')) return 'Opera';
  return 'Browser';
}

function getOSName(userAgent: string): string {
  if (userAgent.includes('iPhone') || userAgent.includes('iPad')) return 'iOS';
  if (userAgent.includes('Android')) return 'Android';
  if (userAgent.includes('Win')) return 'Windows';
  if (userAgent.includes('Macintosh') || userAgent.includes('Mac OS')) return 'macOS';
  if (userAgent.includes('Linux')) return 'Linux';
  return 'OS';
}

export function getDeviceInfo(): DeviceInfo {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const os = getOSName(userAgent);
  const browser = getBrowserName(userAgent);

  const isElectron = isElectronEnvironment(userAgent);

  let deviceType: 'DESKTOP' | 'MOBILE';
  let deviceName: string;

  if (isElectron) {
    deviceType = 'DESKTOP';
    deviceName = `VMAFINTAX Desktop (${os})`;
  } else {
    const isMobileScreen = typeof window !== 'undefined' && window.innerWidth <= 768;
    const isMobileAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
    deviceType = isMobileAgent || isMobileScreen ? 'MOBILE' : 'DESKTOP';
    deviceName = `${browser} on ${os}`;
  }

  // Persistent browser / container device UUID
  let deviceHash = '';
  if (typeof localStorage !== 'undefined') {
    deviceHash = localStorage.getItem('lms_device_uuid') || '';
    if (!deviceHash) {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        deviceHash = 'dev-' + crypto.randomUUID();
      } else {
        deviceHash = 'dev-' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
      }
      localStorage.setItem('lms_device_uuid', deviceHash);
    }
  } else {
    deviceHash = 'dev-fallback-' + Date.now().toString(36);
  }

  return {
    deviceHash,
    deviceName,
    deviceType,
  };
}
