'use client';

import { useEffect, useState } from 'react';
import { Info, Monitor, Smartphone, Trash2 } from 'lucide-react';
import { MobileHeader } from '@/components/mobile';
import { MobileButton, MobileCanvas } from './mobile-ui';
import { useSignOut } from './use-sign-out';

function describeDevice(userAgent: string): { device: string; browser: string; mobile: boolean } {
  const ua = userAgent || '';
  const mobile = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
  let device = 'This browser';
  if (/iPhone/i.test(ua)) device = 'iPhone';
  else if (/iPad/i.test(ua)) device = 'iPad';
  else if (/Android/i.test(ua)) {
    const match = /Android[^;]*;\s*([^;)]+?)(?:\s+Build|\))/i.exec(ua);
    device = match?.[1]?.trim() || 'Android device';
  } else if (/Windows/i.test(ua)) device = 'Windows PC';
  else if (/Macintosh|Mac OS X/i.test(ua)) device = 'Mac';
  else if (/Linux/i.test(ua)) device = 'Linux device';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  return { device, browser, mobile };
}

export function MobileDevices({ email }: { email: string }) {
  const signOut = useSignOut();
  const [info, setInfo] = useState<{ device: string; browser: string; mobile: boolean } | null>(
    null,
  );
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setInfo(describeDevice(navigator.userAgent));
  }, []);

  const DeviceIcon = info?.mobile ? Smartphone : Monitor;

  return (
    <div className="lg:hidden">
      <MobileHeader title="Device Management" backHref="/settings" />
      <MobileCanvas>
        <div className="space-y-4">
          <div className="mobile-card relative p-4">
            <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-success px-2.5 py-1 text-[10px] font-semibold leading-none text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden />
              Active Device
            </span>
            <span className="grid h-5 w-5 place-items-center rounded-full bg-ink-950 text-[10px] font-semibold text-white">
              1
            </span>
            <div className="mt-3 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <DeviceIcon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold text-[#323232]">
                  {info ? info.device : 'This device'}
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#323232]">
                  {info ? info.browser : 'Current browser'}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-xs text-ink-600">Signed in as {email}</p>
                  <p className="text-xs italic text-[#7c7c7c]">Active now</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
            <p>
              Session listing for other devices is not available in this build. Changing your
              password signs out every other session.
            </p>
          </div>

          <MobileButton
            variant="danger"
            loading={working}
            onClick={async () => {
              setWorking(true);
              await signOut();
            }}
            icon={<Trash2 className="h-4 w-4" aria-hidden />}
          >
            Sign Out of This Device
          </MobileButton>
        </div>
      </MobileCanvas>
    </div>
  );
}
