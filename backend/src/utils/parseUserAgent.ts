export interface ParsedUserAgent {
  browser: string;
  os: string;
  platform: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  name: string;
}

/** Small dependency-free user-agent heuristic for device labels. */
export function parseUserAgent(userAgent: string): ParsedUserAgent {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /CriOS/.test(userAgent)
        ? 'Chrome'
        : /FxiOS/.test(userAgent)
          ? 'Firefox'
          : /Chrome\//.test(userAgent)
            ? 'Chrome'
            : /Firefox\//.test(userAgent)
              ? 'Firefox'
              : /Safari\//.test(userAgent)
                ? 'Safari'
                : 'Unknown browser';

  const os = /Windows NT/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS';

  const platform: ParsedUserAgent['platform'] = /iPad|Tablet/.test(userAgent)
    ? 'tablet'
    : /Android|iPhone|iPod/.test(userAgent)
      ? 'mobile'
      : userAgent.length > 0
        ? 'desktop'
        : 'unknown';

  return { browser, os, platform, name: `${browser} on ${os}` };
}
