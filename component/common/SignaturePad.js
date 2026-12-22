import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/**
 * Lightweight zero-native-dependency finger Signature Pad for e-POD capture.
 * Renders captured strokes as smooth positioned dots/segments and serializes to JSON.
 */
export default function SignaturePad({ onChange, height = 150 }) {
  const [strokes, setStrokes] = useState([]);
  const strokesRef = useRef([]);

  const emitChange = (nextStrokes) => {
    strokesRef.current = nextStrokes;
    setStrokes([...nextStrokes]);
    if (typeof onChange === 'function') {
      const hasInk = nextStrokes.some((s) => s.length > 1);
      onChange(hasInk ? JSON.stringify({ strokes: nextStrokes }) : null);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        emitChange([...strokesRef.current, [{ x: Math.round(locationX), y: Math.round(locationY) }]]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const current = strokesRef.current;
        if (current.length === 0) return;
        const lastStroke = current[current.length - 1];
        const prev = lastStroke[lastStroke.length - 1];
        const x = Math.round(locationX);
        const y = Math.round(locationY);
        if (prev && Math.hypot(x - prev.x, y - prev.y) < 3) return;
        const updated = [...current.slice(0, -1), [...lastStroke, { x, y }]];
        emitChange(updated);
      },
    })
  ).current;

  const handleClear = () => emitChange([]);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.pad, { height }]} {...panResponder.panHandlers}>
        {strokes.length === 0 && (
          <Text style={styles.placeholder}>Sign here with finger (Receiver e-Signature)</Text>
        )}
        {strokes.map((stroke, sIdx) =>
          stroke.map((pt, pIdx) => (
            <View
              key={`${sIdx}-${pIdx}`}
              style={[styles.dot, { left: pt.x - 2, top: pt.y - 2 }]}
              pointerEvents="none"
            />
          ))
        )}
      </View>
      <View style={styles.footer}>
        <Text style={styles.hint}>
          {strokes.length > 0 ? 'Signature captured ✓' : 'Draw receiver signature inside the box'}
        </Text>
        <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
          <Text style={styles.clearText}>Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%' },
  pad: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  placeholder: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
  dot: {
    position: 'absolute',
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: '#0F172A',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  hint: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: '#F1F5F9', borderRadius: 8 },
  clearText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
});
