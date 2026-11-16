import React, { useState } from 'react';
import api from '../lib/api';

export function MfaSetupPage() {
  const [mfaType, setMfaType] = useState<'totp' | 'sms' | 'email' | null>(null);
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verificationToken, setVerificationToken] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [mfaStatus, setMfaStatus] = useState<any>(null);

  const loadMfaStatus = async () => {
    try {
      const response = await api.get('/mfa/status');
      setMfaStatus(response.data.data);
    } catch (error) {
      console.error('Error loading MFA status:', error);
    }
  };

  React.useEffect(() => {
    loadMfaStatus();
  }, []);

  const handleSetupTotp = async () => {
    try {
      setLoading(true);
      const response = await api.post('/mfa/totp/setup');
      const { secret, qrCode, backupCodes } = response.data.data;

      setSecret(secret);
      setQrCode(qrCode);
      setBackupCodes(backupCodes);
      setMfaType('totp');
    } catch (error) {
      console.error('Error setting up TOTP:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTotp = async () => {
    try {
      setLoading(true);
      await api.post('/mfa/totp/verify', { token: verificationToken });
      setVerified(true);
      await loadMfaStatus();
    } catch (error: any) {
      console.error('Error verifying TOTP:', error);
      alert(error.response?.data?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupSmsOtp = async () => {
    try {
      setLoading(true);
      const response = await api.post('/mfa/sms/generate', { phoneNumber });
      setOtp(response.data.data.otp); // For testing
      setMfaType('sms');
    } catch (error) {
      console.error('Error setting up SMS OTP:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySmsOtp = async () => {
    try {
      setLoading(true);
      await api.post('/mfa/sms/verify', { otp });
      setVerified(true);
      alert('SMS MFA enabled successfully!');
      await loadMfaStatus();
    } catch (error: any) {
      console.error('Error verifying SMS OTP:', error);
      alert(error.response?.data?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupEmailOtp = async () => {
    try {
      setLoading(true);
      const response = await api.post('/mfa/email/generate');
      setOtp(response.data.data.otp); // For testing
      setMfaType('email');
    } catch (error) {
      console.error('Error setting up Email OTP:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    try {
      setLoading(true);
      await api.post('/mfa/email/verify', { otp });
      setVerified(true);
      alert('Email MFA verified successfully!');
      await loadMfaStatus();
    } catch (error: any) {
      console.error('Error verifying Email OTP:', error);
      alert(error.response?.data?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  const downloadBackupCodes = () => {
    const content = backupCodes.join('\n');
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(content));
    element.setAttribute('download', 'coffee-erp-backup-codes.txt');
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Multi-Factor Authentication Setup</h1>

      {/* MFA Status */}
      {mfaStatus && (
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-bold mb-4">Your MFA Status</h2>
          <div className="space-y-2">
            <p>
              <span className="font-semibold">TOTP Enabled:</span>{' '}
              {mfaStatus.totpEnabled ? (
                <span className="text-green-600">✓ Yes</span>
              ) : (
                <span className="text-gray-600">Not enabled</span>
              )}
            </p>
            <p>
              <span className="font-semibold">Backup Codes:</span>{' '}
              {mfaStatus.backupCodesCount > 0 ? (
                <span className="text-green-600">{mfaStatus.backupCodesCount} codes available</span>
              ) : (
                <span className="text-gray-600">None</span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* MFA Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* TOTP Option */}
        <div className="border-2 border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold mb-4">🔐 TOTP</h3>
          <p className="text-gray-600 mb-4">Use authenticator app like Google Authenticator</p>
          <button
            onClick={handleSetupTotp}
            disabled={loading || mfaStatus?.totpEnabled}
            className="w-full bg-blue-600 text-white py-2 rounded px-4 disabled:opacity-50"
          >
            {mfaStatus?.totpEnabled ? 'Already Enabled' : 'Setup TOTP'}
          </button>
        </div>

        {/* SMS OTP Option */}
        <div className="border-2 border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold mb-4">📱 SMS OTP</h3>
          <p className="text-gray-600 mb-4">Receive one-time codes via SMS</p>
          <button
            onClick={() => setMfaType('sms')}
            className="w-full bg-blue-600 text-white py-2 rounded px-4"
          >
            Setup SMS OTP
          </button>
        </div>

        {/* Email OTP Option */}
        <div className="border-2 border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold mb-4">📧 Email OTP</h3>
          <p className="text-gray-600 mb-4">Receive one-time codes via email</p>
          <button
            onClick={() => setMfaType('email')}
            className="w-full bg-blue-600 text-white py-2 rounded px-4"
          >
            Setup Email OTP
          </button>
        </div>
      </div>

      {/* TOTP Setup */}
      {mfaType === 'totp' && !verified && (
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-bold mb-6">Setup TOTP Authentication</h2>

          {qrCode && (
            <>
              <div className="mb-6">
                <h3 className="font-semibold mb-3">Step 1: Scan QR Code</h3>
                <img src={qrCode} alt="QR Code" className="w-48 h-48 mx-auto border p-4 bg-white" />
                <p className="text-sm text-gray-600 mt-2 text-center">
                  Scan with Google Authenticator, Authy, or Microsoft Authenticator
                </p>
              </div>

              <div className="mb-6">
                <h3 className="font-semibold mb-3">Secret Key (Manual Entry)</h3>
                <div className="bg-gray-100 p-4 rounded flex items-center justify-between">
                  <code className="font-mono text-sm">{secret}</code>
                  <button
                    onClick={() => copyToClipboard(secret)}
                    className="text-blue-600 hover:text-blue-700"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div className="mb-6">
                <h3 className="font-semibold mb-3">Step 2: Enter 6-Digit Code</h3>
                <input
                  type="text"
                  placeholder="000000"
                  value={verificationToken}
                  onChange={(e) => setVerificationToken(e.target.value)}
                  maxLength={6}
                  className="w-full px-4 py-2 border rounded text-center text-2xl tracking-widest"
                />
              </div>

              <button
                onClick={handleVerifyTotp}
                disabled={loading || verificationToken.length !== 6}
                className="w-full bg-green-600 text-white py-2 rounded px-4 disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify & Enable'}
              </button>
            </>
          )}

          {backupCodes.length > 0 && !verified && (
            <div className="mt-6 pt-6 border-t">
              <h3 className="font-semibold mb-3">Backup Codes</h3>
              <p className="text-sm text-gray-600 mb-3">
                Save these codes in a safe place. You can use them if you lose access to your authenticator app.
              </p>
              <div className="bg-gray-100 p-4 rounded mb-4">
                {backupCodes.map((code, i) => (
                  <div key={i} className="font-mono text-sm">
                    {code}
                  </div>
                ))}
              </div>
              <button
                onClick={downloadBackupCodes}
                className="bg-gray-600 text-white py-2 px-4 rounded text-sm"
              >
                Download Codes
              </button>
            </div>
          )}
        </div>
      )}

      {/* SMS Setup */}
      {mfaType === 'sms' && !verified && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-6">Setup SMS OTP</h2>

          {!otp ? (
            <>
              <div className="mb-6">
                <label className="block font-semibold mb-2">Phone Number</label>
                <input
                  type="tel"
                  placeholder="+1 (555) 123-4567"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-4 py-2 border rounded"
                />
              </div>

              <button
                onClick={handleSetupSmsOtp}
                disabled={loading || !phoneNumber}
                className="w-full bg-blue-600 text-white py-2 rounded px-4 disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send OTP'}
              </button>
            </>
          ) : (
            <>
              <p className="text-gray-600 mb-4">
                A one-time code has been sent to {phoneNumber}. Enter it below:
              </p>

              <input
                type="text"
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                className="w-full px-4 py-2 border rounded text-center text-2xl tracking-widest mb-4"
              />

              <button
                onClick={handleVerifySmsOtp}
                disabled={loading || otp.length !== 6}
                className="w-full bg-green-600 text-white py-2 rounded px-4 disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify & Enable'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Email Setup */}
      {mfaType === 'email' && !verified && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-6">Setup Email OTP</h2>

          {!otp ? (
            <button
              onClick={handleSetupEmailOtp}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2 rounded px-4 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send OTP to Email'}
            </button>
          ) : (
            <>
              <p className="text-gray-600 mb-4">
                A one-time code has been sent to your email. Enter it below:
              </p>

              <input
                type="text"
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                className="w-full px-4 py-2 border rounded text-center text-2xl tracking-widest mb-4"
              />

              <button
                onClick={handleVerifyEmailOtp}
                disabled={loading || otp.length !== 6}
                className="w-full bg-green-600 text-white py-2 rounded px-4 disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify & Enable'}
              </button>
            </>
          )}
        </div>
      )}

      {verified && (
        <div className="bg-green-50 border-2 border-green-200 rounded-lg p-6 text-center">
          <p className="text-2xl mb-2">✓ Success!</p>
          <p className="text-gray-700">Your MFA has been set up successfully.</p>
        </div>
      )}
    </div>
  );
}
