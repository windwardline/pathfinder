import type { MetadataRoute } from 'next';
import { GUIDES } from '@/lib/guide/guides';
import { openGuides } from '@/lib/guide/visibility';
import { SITE_ORIGIN } from '@/lib/site';

// Each guide's setting is read when asked, not when built.
export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/', '/example', '/privacy', ...openGuides().map(guide => GUIDES[guide].path)];
  return paths.map(path => ({ url: `${SITE_ORIGIN}${path}` }));
}
