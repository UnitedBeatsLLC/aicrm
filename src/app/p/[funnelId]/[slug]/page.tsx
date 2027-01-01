import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';
import { MapPin, Tag } from 'lucide-react';
import prisma from '@/lib/db/prisma';
import {
  isValidFunnelRouteParam,
  normalizePageSlug,
  readStoredLandingPageContent,
  slugLookupCandidates,
} from '@/lib/funnels/landing-page';
import LandingPageCaptureForm from '@/components/LandingPageCaptureForm';

export const dynamic = 'force-dynamic';

interface PublicLandingPageProps {
  params: Promise<{ funnelId: string; slug: string }>;
}

async function loadPublishedPage(funnelId: string, slug: string) {
  if (!isValidFunnelRouteParam(funnelId)) return null;
  const candidates = slugLookupCandidates(slug);
  if (candidates.length === 0) return null;

  const page = await prisma.landingPage.findFirst({
    where: {
      funnelId,
      slug: { in: candidates },
      published: true,
    },
    include: {
      funnel: { select: { id: true, name: true, tenantId: true } },
    },
  });
  if (!page) return null;

  const tenant = await prisma.tenant.findUnique({
    where: { id: page.funnel.tenantId },
    select: { appName: true, logoUrl: true, primaryColor: true },
  });

  return { page, tenant };
}

export async function generateMetadata({ params }: PublicLandingPageProps): Promise<Metadata> {
  const { funnelId, slug } = await params;
  const loaded = await loadPublishedPage(funnelId, slug);
  if (!loaded) {
    return { title: 'Page Not Found' };
  }
  const { page } = loaded;
  const content = readStoredLandingPageContent(page.content);
  return {
    title: content.headline || page.name,
    description: content.subheadline || content.body.slice(0, 160) || undefined,
  };
}

export default async function PublicLandingPage({ params }: PublicLandingPageProps) {
  const { funnelId, slug } = await params;
  const loaded = await loadPublishedPage(funnelId, slug);
  if (!loaded) {
    notFound();
  }

  const { page, tenant } = loaded;
  const content = readStoredLandingPageContent(page.content);
  const canonicalSlug = normalizePageSlug(page.slug) || normalizePageSlug(slug) || 'home';
  const brandName = tenant?.appName?.trim() || 'Real Estate';
  const brandColor =
    tenant?.primaryColor && /^#[0-9a-fA-F]{6}$/.test(tenant.primaryColor.trim())
      ? tenant.primaryColor.trim()
      : null;

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 py-10 px-4">
      <div className="mx-auto max-w-3xl bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {content.imageUrl && (
          <div className="relative w-full h-64 sm:h-80 bg-gray-100 overflow-hidden">
            <Image
              src={content.imageUrl}
              alt={content.headline || page.name}
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex items-center justify-between gap-4 text-xs text-gray-500">
            <span className="inline-flex items-center gap-2 font-medium uppercase tracking-wide text-gray-800">
              {tenant?.logoUrl && (
                <Image
                  src={tenant.logoUrl}
                  alt={brandName}
                  width={20}
                  height={20}
                  unoptimized
                  className="h-5 w-auto object-contain"
                />
              )}
              {brandName}
            </span>
            <span>{page.funnel.name}</span>
          </div>

          <header className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900">
              {content.headline || page.name}
            </h1>
            {content.subheadline && (
              <p className="text-lg text-gray-600">{content.subheadline}</p>
            )}
          </header>

          {(content.propertyAddress || content.price) && (
            <div className="flex flex-wrap gap-3">
              {content.propertyAddress && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-800">
                  <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  {content.propertyAddress}
                </div>
              )}
              {content.price && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700">
                  <Tag className="w-4 h-4" aria-hidden="true" />
                  {content.price}
                </div>
              )}
            </div>
          )}

          {content.body && (
            <div className="prose prose-gray max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
              {content.body}
            </div>
          )}

          {content.ctaUrl && !content.leadCaptureEnabled && (
            <div>
              <a
                href={content.ctaUrl}
                rel="noopener noreferrer"
                style={brandColor ? { backgroundColor: brandColor } : undefined}
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:opacity-95"
              >
                {content.ctaLabel || 'Learn More'}
              </a>
            </div>
          )}

          {content.leadCaptureEnabled && (
            <section
              aria-label="Contact form"
              className="rounded-xl border border-gray-200 bg-gray-50 p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {content.ctaLabel || 'Request Info'}
                </h2>
                <p className="text-sm text-gray-600 mt-0.5">
                  Fill out the form below and we will follow up shortly.
                </p>
              </div>
              <LandingPageCaptureForm
                funnelId={page.funnel.id}
                slug={canonicalSlug}
                ctaLabel={content.ctaLabel || 'Request Info'}
              />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
