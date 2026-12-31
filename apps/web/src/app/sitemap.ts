import type { MetadataRoute } from 'next';
import { guideVisible } from '@/lib/guide/visibility';
import { SITE_ORIGIN } from '@/lib/site';

// The guide's setting is read when asked, not when built.
export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/', '/privacy', ...(guideVisible() ? ['/virginia-id'] : [])];
  return paths.map(path => ({ url: `${SITE_ORIGIN}${path}` }));
}
