import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import {
  getActiveServerOrigin,
  probeBackendServer,
  resetApiServerOrigin,
  updateApiServerOrigin,
} from '../services/api';
import { colors } from '../theme/tokens';
import { ErrorBanner, InputField, PortalModal, PrimaryButton, SecondaryButton } from './UI';

interface ServerConfigModalProps {
  visible: boolean;
  onClose: () => void;
  onServerUpdated?: (newOrigin: string) => void;
}

export default function ServerConfigModal({
  visible,
  onClose,
  onServerUpdated,
}: ServerConfigModalProps) {
  const [serverInput, setServerInput] = useState(getActiveServerOrigin());
  const [serverError, setServerError] = useState('');
  const [probeMsg, setProbeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    if (visible) {
      setServerInput(getActiveServerOrigin());
      setServerError('');
      setProbeMsg(null);
    }
  }, [visible]);

  async function handleTest(url?: string) {
    setServerError('');
    setProbeMsg(null);
    setProbing(true);
    const res = await probeBackendServer(url ?? serverInput);
    setProbing(false);
    setProbeMsg({ ok: res.ok, text: res.message });
  }

  async function handleAutoDetect() {
    setServerError('');
    setProbeMsg(null);
    const detected = await resetApiServerOrigin();
    setServerInput(detected);
    onServerUpdated?.(detected);
    await handleTest(detected);
  }

  async function handleSave() {
    setServerError('');
    try {
      const updated = await updateApiServerOrigin(serverInput);
      onServerUpdated?.(updated);
      onClose();
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Invalid server URL';
      setServerError(msg);
    }
  }

  return (
    <PortalModal visible={visible} onClose={onClose} title="Backend API Server" icon="⚙️">
      <Text style={{ color: colors.text2, fontSize: 13, lineHeight: 19, marginBottom: 14 }}>
        Point the mobile app to your running Flavor Coffee ERP backend server (e.g.
        http://YOUR-PC-LAN-IP:3000 on Expo Go, http://10.0.2.2:3000 on Android Emulator, or
        http://localhost:3000 via adb reverse).
      </Text>
      <InputField
        label="Backend Origin URL"
        value={serverInput}
        onChangeText={(v) => {
          setServerInput(v);
          setProbeMsg(null);
          setServerError('');
        }}
        placeholder="http://192.168.1.100:3000"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ErrorBanner message={serverError} />
      {probeMsg ? (
        <View
          style={{
            padding: 10,
            borderRadius: 8,
            marginBottom: 12,
            backgroundColor: probeMsg.ok ? colors.greenDim : colors.redDim,
            borderWidth: 1,
            borderColor: probeMsg.ok ? colors.greenBorder : colors.redBorder,
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              lineHeight: 18,
              color: probeMsg.ok ? colors.greenSoft : colors.redSoft,
            }}
          >
            {probeMsg.text}
          </Text>
        </View>
      ) : null}
      <SecondaryButton
        title={probing ? 'Testing...' : 'Test Connection'}
        onPress={() => handleTest()}
        disabled={probing}
        style={{ marginBottom: 10 }}
      />
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <SecondaryButton
          title="Auto-Detect"
          onPress={handleAutoDetect}
          disabled={probing}
          style={{ flex: 1, minWidth: 110 }}
        />
        <PrimaryButton
          title="Save Server"
          onPress={handleSave}
          color={colors.indigo}
          style={{ flex: 1, minWidth: 110 }}
        />
      </View>
    </PortalModal>
  );
}

