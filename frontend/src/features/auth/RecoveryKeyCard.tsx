import { Check, Copy, Download, KeyRound, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';

interface RecoveryKeyCardProps {
  recoveryKey: string;
  onContinue: () => void;
  continueLabel?: string;
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function downloadKey(value: string): void {
  const content = [
    'ROMA - Owner Recovery Key',
    '=========================',
    '',
    'Keep this key private. It is shown only once.',
    'Anyone with this key can reset your ROMA owner password.',
    '',
    value,
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'roma-recovery-key.txt';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function RecoveryKeyCard({
  recoveryKey,
  onContinue,
  continueLabel = 'Continue',
}: RecoveryKeyCardProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleCopy(): Promise<void> {
    const ok = await copyText(recoveryKey);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
          <KeyRound className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">Save your recovery key</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            If you forget your password or lose an approved device, this key restores access. It is
            shown <strong className="font-semibold text-slate-700 dark:text-slate-200">only once</strong>.
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Recovery key
        </p>
        <p className="mt-1.5 select-all break-all font-mono text-sm leading-relaxed text-slate-900 dark:text-slate-100">
          {recoveryKey}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => void handleCopy()}>
          {copied ? (
            <Check className="size-4 text-green-600" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy key'}
        </Button>
        <Button variant="secondary" onClick={() => downloadKey(recoveryKey)}>
          <Download className="size-4" aria-hidden="true" />
          Download .txt
        </Button>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Keep it offline and private — never share it by chat or email. Store it somewhere only
          you can access. ROMA cannot show this key again.
        </p>
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
          className="mt-0.5 size-4 rounded border-slate-300 accent-brand-700 dark:border-slate-600"
        />
        <span>I have saved my recovery key in a safe place.</span>
      </label>

      <Button className="mt-4 w-full" disabled={!saved} onClick={onContinue}>
        {continueLabel}
      </Button>
    </div>
  );
}
