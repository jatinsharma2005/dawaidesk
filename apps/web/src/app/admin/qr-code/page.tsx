'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Download, Printer, RefreshCw } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { QrInfoDto } from '@/types/api';

export default function AdminQrCodePage() {
  const [info, setInfo] = useState<QrInfoDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrAssets, setQrAssets] = useState<{ png: string; svg: string } | null>(null);

  useEffect(() => {
    api
      .getQr()
      .then((d) => {
        setInfo(d);
        setQrAssets(d.preview);
      })
      .catch(() => setError('Could not load QR code configuration.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const generated = await api.generateQr({ size: 1024, margin: 2 });
      setQrAssets({ png: generated.png, svg: generated.svg });
      setInfo((prev) =>
        prev
          ? {
              ...prev,
              url: generated.url,
              lastGeneratedAt: generated.generatedAt,
              generatedForUrl: generated.url,
              upToDate: true,
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'QR generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  function downloadPng() {
    if (!qrAssets) return;
    const a = document.createElement('a');
    a.href = qrAssets.png;
    a.download = 'dawaidesk-pharmacy-qr.png';
    a.click();
  }

  function downloadSvg() {
    if (!qrAssets) return;
    const blob = new Blob([qrAssets.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dawaidesk-pharmacy-qr.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyUrl() {
    if (!info?.url) return;
    try {
      await navigator.clipboard.writeText(info.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy URL automatically. Copy it manually from the box below.');
    }
  }

  if (loading) return <p className="text-sm text-ink-muted">Loading QR code…</p>;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Counter Display</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">QR Code</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Generate, download and print a scannable QR code pointing to your configured public pharmacy website.
          </p>
        </div>
        <Button onClick={() => void handleGenerate()} disabled={generating || !info?.url}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {generating ? 'Generating…' : 'Generate & record QR'}
        </Button>
      </div>

      {error ? <Alert tone="danger" className="no-print">{error}</Alert> : null}

      {!info?.url ? (
        <Alert tone="warn" title="Public website URL not configured">
          Add your pharmacy&apos;s public website URL in{' '}
          <Link href="/admin/settings" className="font-medium underline">
            Settings
          </Link>{' '}
          before generating a counter QR code.
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Printable QR Poster Card */}
          <Card className="lg:col-span-6">
            <CardContent className="flex flex-col items-center p-8 text-center">
              <p className="eyebrow">Pharmacy Public Information</p>
              <h2 className="heading-editorial mt-1 text-2xl font-normal text-ink">{info.pharmacyName}</h2>
              <p className="mt-2 max-w-xs text-xs text-ink-muted">
                Scan to view drug licence details, registered pharmacist information and current medicine availability.
              </p>

              {qrAssets?.png ? (
                <div className="mt-6 rounded border border-line bg-white p-4">
                  <img
                    src={qrAssets.png}
                    alt={`QR code linking to ${info.url}`}
                    className="h-56 w-56 object-contain"
                  />
                </div>
              ) : null}

              <p className="mt-4 break-all font-mono text-xs text-ink-secondary">{info.url}</p>
            </CardContent>
          </Card>

          {/* Controls & Status */}
          <Card className="no-print lg:col-span-6">
            <CardHeader>
              <CardTitle>QR Code Actions & Details</CardTitle>
              <CardDescription>
                Always verify the destination URL points to your live domain before printing for the billing counter.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink">Destination URL</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={info.url}
                    aria-label="Configured public website URL"
                    className="h-10 flex-1 rounded border border-line-strong bg-canvas px-3 font-mono text-xs text-ink"
                  />
                  <Button variant="secondary" onClick={() => void copyUrl()}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
                <p className="text-xs text-ink-muted">
                  Source: {info.urlSource === 'settings' ? 'Saved in Settings' : 'Environment default'}.{' '}
                  <Link href="/admin/settings" className="underline hover:text-ink">
                    Change URL in Settings
                  </Link>
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-y border-line py-4 text-xs">
                <div>
                  <dt className="text-ink-muted">Last Generated</dt>
                  <dd className="mt-1 font-medium text-ink">{formatDateTime(info.lastGeneratedAt)}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Checklist Status</dt>
                  <dd className="mt-1 font-medium text-ink">
                    {info.upToDate ? 'Up to date for current URL' : 'Click "Generate & record QR"'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={downloadPng} disabled={!qrAssets}>
                  <Download className="h-4 w-4" /> Download PNG
                </Button>
                <Button variant="secondary" onClick={downloadSvg} disabled={!qrAssets}>
                  <Download className="h-4 w-4" /> Download SVG
                </Button>
                <Button variant="secondary" onClick={() => window.print()} disabled={!qrAssets}>
                  <Printer className="h-4 w-4" /> Print counter card
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
