import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/tokens';
import { SignatureStroke, strokesToPngDataUrl } from '../utils/signaturePng';

interface SignaturePadProps {
  onChange: (pngDataUrl: string | null) => void;
  onDrawingChange?: (drawing: boolean) => void;
}

function strokeToSvgPath(points: SignatureStroke): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${(p.y + 0.5).toFixed(1)}`;
  }
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export default function SignaturePad({ onChange, onDrawingChange }: SignaturePadProps) {
  const [strokes, setStrokes] = useState<SignatureStroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<SignatureStroke>([]);
  const [size, setSize] = useState({ width: 320, height: 150 });
  const strokesRef = useRef<SignatureStroke[]>([]);
  const currentRef = useRef<SignatureStroke>([]);
  const sizeRef = useRef({ width: 320, height: 150 });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onDrawingChange?.(true);
          const { locationX, locationY } = evt.nativeEvent;
          const pt = {
            x: Math.max(0, Math.min(sizeRef.current.width, locationX)),
            y: Math.max(0, Math.min(sizeRef.current.height, locationY)),
          };
          currentRef.current = [pt];
          setCurrentStroke([pt]);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const pt = {
            x: Math.max(0, Math.min(sizeRef.current.width, locationX)),
            y: Math.max(0, Math.min(sizeRef.current.height, locationY)),
          };
          currentRef.current = [...currentRef.current, pt];
          setCurrentStroke(currentRef.current);
        },
        onPanResponderRelease: () => {
          onDrawingChange?.(false);
          if (currentRef.current.length > 0) {
            const next = [...strokesRef.current, currentRef.current];
            strokesRef.current = next;
            setStrokes(next);
            currentRef.current = [];
            setCurrentStroke([]);
            const png = strokesToPngDataUrl(next, sizeRef.current.width, sizeRef.current.height);
            onChange(png);
          }
        },
        onPanResponderTerminate: () => {
          onDrawingChange?.(false);
        },
      }),
    [onChange, onDrawingChange],
  );

  const handleClear = () => {
    strokesRef.current = [];
    currentRef.current = [];
    setStrokes([]);
    setCurrentStroke([]);
    onChange(null);
  };

  const hasSignature = strokes.length > 0 || currentStroke.length > 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>Customer Touch Signature</Text>
        <TouchableOpacity onPress={handleClear}>
          <Text style={styles.clearText}>Clear Signature</Text>
        </TouchableOpacity>
      </View>

      <View
        style={styles.pad}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) {
            sizeRef.current = { width, height };
            setSize({ width, height });
          }
        }}
        {...panResponder.panHandlers}
      >
        <Svg width={size.width} height={size.height}>
          {strokes.map((st, idx) => (
            <Path
              key={`st-${idx}`}
              d={strokeToSvgPath(st)}
              stroke="#111827"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          {currentStroke.length > 0 && (
            <Path
              d={strokeToSvgPath(currentStroke)}
              stroke="#111827"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          )}
        </Svg>
        {!hasSignature && (
          <View pointerEvents="none" style={styles.placeholderOverlay}>
            <Text style={styles.placeholderText}>Sign with finger here</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text2,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.amber,
  },
  pad: {
    width: '100%',
    height: 150,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
    overflow: 'hidden',
    position: 'relative',
  },
  placeholderOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
});
