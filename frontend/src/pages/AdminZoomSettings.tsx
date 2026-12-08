import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useToast } from '../components/common/Toast';
import {
  Video,
  Key,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Save,
  Eye,
  EyeOff,
  ExternalLink,
  HelpCircle,
  Radio,
  Lock,
  Layers,
  Sparkles,
} from 'lucide-react';

interface ZoomConfigData {
  isConfigured: boolean;
  isEnabled: boolean;
  source: 'DATABASE' | 'ENV' | 'NOT_CONFIGURED';
  accountId: string;
  clientId: string;
  clientSecret: string;
  webhookSecretToken: string;
  updatedAt?: string | null;
  updatedByUserId?: string | null;
}

interface AdminZoomSettingsProps {
  onNotify?: (msg: { type: 'success' | 'error'; text: string }) => void;
}

export const AdminZoomSettings: React.FC<AdminZoomSettingsProps> = ({ onNotify }) => {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    timestamp?: string;
  } | null>(null);

  // Form Fields
  const [accountId, setAccountId] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [webhookSecretToken, setWebhookSecretToken] = useState('');
  const [isEnabled, setIsEnabled] = useState(false);
  const [source, setSource] = useState<'DATABASE' | 'ENV' | 'NOT_CONFIGURED'>('NOT_CONFIGURED');
  const [isConfigured, setIsConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  // Visibility toggles for masked secrets
  const [showClientSecret, setShowClientSecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);

  // Copied state for webhook URL
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Construct absolute webhook URL
  const webhookUrl = `${window.location.origin}/api/v1/integrations/zoom/webhook`;

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/integrations/zoom');
      const data: ZoomConfigData = res.data.data;
      setAccountId(data.accountId || '');
      setClientId(data.clientId || '');
      setClientSecret(data.clientSecret || '');
      setWebhookSecretToken(data.webhookSecretToken || '');
      setIsEnabled(Boolean(data.isEnabled));
      setSource(data.source);
      setIsConfigured(Boolean(data.isConfigured));
      setUpdatedAt(data.updatedAt || null);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to load Zoom integration settings';
      showToast(msg, 'error');
      if (onNotify) onNotify({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTestResult(null);

    try {
      const res = await api.post('/admin/integrations/zoom', {
        accountId: accountId.trim(),
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        webhookSecretToken: webhookSecretToken.trim(),
        isEnabled,
      });

      const updated = res.data.data;
      setClientSecret(updated.clientSecret);
      setWebhookSecretToken(updated.webhookSecretToken);
      setIsEnabled(updated.isEnabled);
      setSource('DATABASE');
      setIsConfigured(true);
      setUpdatedAt(updated.updatedAt || new Date().toISOString());

      const successMsg = 'Zoom integration settings saved successfully.';
      showToast(successMsg, 'success');
      if (onNotify) onNotify({ type: 'success', text: successMsg });
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to save Zoom settings';
      showToast(msg, 'error');
      if (onNotify) onNotify({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleTestHandshake = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      // Pass the current field values so admins can test credentials before saving
      const payload: Record<string, string> = {};
      if (accountId.trim()) payload.accountId = accountId.trim();
      if (clientId.trim()) payload.clientId = clientId.trim();
      if (clientSecret.trim()) payload.clientSecret = clientSecret.trim();

      const res = await api.post('/admin/integrations/zoom/test', payload);
      const msg = res.data.message || 'Handshake successful. Connected to Zoom Account.';
      setTestResult({
        success: true,
        message: msg,
        timestamp: new Date().toLocaleTimeString(),
      });
      showToast(msg, 'success');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Handshake failed. Check credentials and permissions.';
      setTestResult({
        success: false,
        message: msg,
        timestamp: new Date().toLocaleTimeString(),
      });
      showToast(msg, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    showToast('Webhook endpoint copied to clipboard', 'info');
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-3" />
        <h3 className="text-sm font-bold text-slate-800">Loading Zoom Integration Settings...</h3>
        <p className="text-xs text-slate-400 mt-1">Retrieving secured OAuth credentials and webhook configurations.</p>
      </div>
    );
  }

  // Derive connection badge status
  const connectionState = !isConfigured
    ? 'NOT_CONFIGURED'
    : !isEnabled
    ? 'DISABLED'
    : 'CONNECTED';

  return (
    <div className="space-y-6">
      {/* Header Banner & Live Status Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 shadow-xs">
            <Video className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Zoom Cloud Recording Integration
              </h2>
              {/* Dynamic Status Pill */}
              {connectionState === 'CONNECTED' && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  CONNECTED
                </span>
              )}
              {connectionState === 'DISABLED' && (
                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-extrabold inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  DISABLED
                </span>
              )}
              {connectionState === 'NOT_CONFIGURED' && (
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-extrabold inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                  NOT CONFIGURED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Configure centralized Server-to-Server OAuth credentials to automate Cloud Recording imports into instructor media libraries.
            </p>
            <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400 font-medium">
              <span className="inline-flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                Active Source:{' '}
                <strong className="text-slate-700">
                  {source === 'DATABASE' ? 'Database (Admin Override)' : source === 'ENV' ? 'Environment Fallback (.env)' : 'None'}
                </strong>
              </span>
              {updatedAt && (
                <>
                  <span>•</span>
                  <span>Last Updated: {new Date(updatedAt).toLocaleString()}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top Action Quick Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={testing}
            onClick={handleTestHandshake}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? 'Testing OAuth...' : 'Test Handshake'}</span>
          </button>
        </div>
      </div>

      {/* Test Diagnostic Result Alert (if available) */}
      {testResult && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-start justify-between border shadow-xs animate-in fade-in duration-150 ${
            testResult.success
              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
              : 'bg-rose-50 text-rose-900 border-rose-300'
          }`}
        >
          <div className="flex items-start gap-3">
            {testResult.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold">
                {testResult.success ? 'OAuth Handshake Verified' : 'Handshake Verification Failed'}
              </p>
              <p className="text-[11px] mt-0.5 opacity-90">{testResult.message}</p>
              {testResult.timestamp && (
                <p className="text-[10px] text-slate-400 mt-1">Verified at {testResult.timestamp}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setTestResult(null)}
            className="text-slate-400 hover:text-slate-700 font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Settings Form & Integration Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Form */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">OAuth Credentials & Access Control</h3>
                  <p className="text-[11px] text-slate-500">Credentials are encrypted and safely stored in the database.</p>
                </div>
              </div>

              {/* Master Enabled Toggle */}
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-700">Enable Integration</span>
                <button
                  type="button"
                  onClick={() => setIsEnabled(!isEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                      isEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Account ID */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Zoom Account ID <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder="e.g. AbC123XyZ456..."
                className="w-full text-xs font-mono p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Found on your Zoom App Marketplace app page under <strong>App Credentials</strong>.
              </p>
            </div>

            {/* Client ID */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Zoom Client ID <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="e.g. u1v2w3x4y5z..."
                className="w-full text-xs font-mono p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                The OAuth Client Identifier generated for your Server-to-Server OAuth application.
              </p>
            </div>

            {/* Client Secret */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Zoom Client Secret <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showClientSecret ? 'text' : 'password'}
                  required
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder="Paste or update client secret"
                  className="w-full text-xs font-mono p-3 pr-10 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowClientSecret(!showClientSecret)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showClientSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Masked for security. Re-enter only if you wish to change the existing secret.
              </p>
            </div>

            {/* Webhook Secret Token */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Webhook Secret Token <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showWebhookSecret ? 'text' : 'password'}
                  required
                  value={webhookSecretToken}
                  onChange={(e) => setWebhookSecretToken(e.target.value)}
                  placeholder="Secret Token from Zoom Webhook Subscription"
                  className="w-full text-xs font-mono p-3 pr-10 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowWebhookSecret(!showWebhookSecret)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showWebhookSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Used to verify incoming Zoom webhook HMAC signatures (SHA-256) and challenge response tests (CRC).
              </p>
            </div>

            {/* Submit / Save Button */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <span className="text-[11px] text-slate-400">
                Updating credentials will immediately refresh active token caches.
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-600/25 transition-all text-xs flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving Settings...' : 'Save Configuration'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right 1 Col: Webhook & Marketplace Setup Instructions */}
        <div className="space-y-6">
          {/* Copyable Webhook URL Pill */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Live Webhook Endpoint</h3>
                <p className="text-[11px] text-slate-500">Provide this URL in your Zoom App configuration.</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Endpoint URL</span>
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
                >
                  {copiedWebhook ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs font-mono font-medium text-slate-800 break-all select-all bg-white p-2.5 rounded-xl border border-slate-200">
                {webhookUrl}
              </p>
            </div>

            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-start gap-2 text-emerald-800 text-[11px]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>CRC Verification Ready:</strong> The backend automatically replies to Zoom's challenge validation request with HMAC SHA-256 tokens upon clicking "Validate".
              </span>
            </div>
          </div>

          {/* Setup Checklist */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Setup Checklist</h3>
                <p className="text-[11px] text-slate-500">Follow these steps on Zoom Marketplace</p>
              </div>
            </div>

            <ol className="text-xs text-slate-600 space-y-3 pl-2">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  1
                </span>
                <span>
                  Log in to{' '}
                  <a
                    href="https://marketplace.zoom.us/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-indigo-600 hover:underline inline-flex items-center gap-0.5"
                  >
                    marketplace.zoom.us
                    <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  and click <strong>Develop &gt; Build App</strong>.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  2
                </span>
                <span>
                  Choose <strong>Server-to-Server OAuth</strong> as the app type and give it a name (e.g. <em>VMAFINTAX LMS</em>).
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  3
                </span>
                <span>
                  Copy the <strong>Account ID</strong>, <strong>Client ID</strong>, and <strong>Client Secret</strong> into the form on the left.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  4
                </span>
                <span>
                  Under <strong>Scopes</strong>, add:
                  <ul className="mt-1 font-mono text-[11px] text-slate-800 list-disc list-inside">
                    <li>recording:read:admin</li>
                    <li>user:read:admin</li>
                  </ul>
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  5
                </span>
                <span>
                  Under <strong>Features &gt; Event Subscriptions</strong>, enable event subscriptions:
                  <ul className="mt-1 space-y-1">
                    <li>• Paste the Webhook URL above.</li>
                    <li>• Copy the generated <strong>Secret Token</strong> into the field above.</li>
                    <li>• Click <strong>Validate</strong>.</li>
                    <li>• Add event: <strong>Cloud Recording &gt; All Recordings have completed</strong> (<code className="font-mono text-[10px] bg-slate-100 px-1 py-0.5 rounded">recording.completed</code>).</li>
                  </ul>
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
                  6
                </span>
                <span>
                  Save and activate your Zoom app. Click <strong>Test Handshake</strong> above to verify!
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
