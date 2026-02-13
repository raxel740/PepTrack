import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Rect, Line, Text as SvgText, G, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { useTheme } from '../utils/theme';

interface SyringeVisualProps {
  syringeSize: 0.5 | 1;
  drawAmount: number; // in mL
  showLabels?: boolean;
}

export const SyringeVisual: React.FC<SyringeVisualProps> = ({
  syringeSize,
  drawAmount,
  showLabels = true,
}) => {
  const t = useTheme();
  const fillPercentage = Math.min(1, Math.max(0, drawAmount / syringeSize));

  const animatedFill = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(animatedFill, {
      toValue: fillPercentage,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [fillPercentage]);

  useEffect(() => {
    if (fillPercentage > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [fillPercentage > 0]);

  const svgHeight = 300;
  const barrelTop = 50;
  const barrelHeight = 200;
  const barrelWidth = 52;
  const barrelLeft = 40;
  const fillHeight = barrelHeight * fillPercentage;
  const drawLineY = barrelTop + barrelHeight - fillHeight;

  // Tick configuration for tuberculin (mL) syringe
  // Minor ticks: every 0.01 mL
  const minorTickCount = syringeSize === 0.5 ? 50 : 100;
  // Major ticks: every 0.1 mL
  const majorTickInterval = 10; // every 10th minor tick = 0.1 mL
  const majorTickIndices: number[] = [];
  for (let i = 0; i <= minorTickCount; i += majorTickInterval) {
    majorTickIndices.push(i);
  }

  // Convert tick index to mL value
  const indexToML = (idx: number) => (idx / minorTickCount) * syringeSize;

  return (
    <View style={styles.container}>
      <Svg height={svgHeight} width={140} viewBox="0 0 140 300">
        <Defs>
          <LinearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.colors.accent} stopOpacity="0.9" />
            <Stop offset="1" stopColor={t.colors.accentDark} stopOpacity="0.7" />
          </LinearGradient>
          <LinearGradient id="barrelGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#2A2A2A" />
            <Stop offset="0.5" stopColor="#1A1A1A" />
            <Stop offset="1" stopColor="#2A2A2A" />
          </LinearGradient>
          <LinearGradient id="needleGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#B0B0B0" />
            <Stop offset="1" stopColor="#808080" />
          </LinearGradient>
        </Defs>

        {/* Plunger rod */}
        <Rect x={62} y={5} width={8} height={barrelTop - 10} fill="#404040" rx={2} />

        {/* Plunger flange */}
        <Rect x={46} y={2} width={40} height={8} fill="#505050" rx={3} stroke="#606060" strokeWidth={0.5} />

        {/* Plunger stopper */}
        <Rect x={barrelLeft + 2} y={barrelTop - 4} width={barrelWidth - 4} height={6} fill="#555" rx={2} />

        {/* Barrel outer */}
        <Rect
          x={barrelLeft - 2}
          y={barrelTop - 2}
          width={barrelWidth + 4}
          height={barrelHeight + 4}
          fill="none"
          stroke="#444"
          strokeWidth={1.5}
          rx={4}
        />

        {/* Barrel body */}
        <Rect
          x={barrelLeft}
          y={barrelTop}
          width={barrelWidth}
          height={barrelHeight}
          fill="url(#barrelGrad)"
          rx={3}
        />

        {/* Fill level */}
        {fillPercentage > 0 && (
          <Rect
            x={barrelLeft + 2}
            y={drawLineY + 1}
            width={barrelWidth - 4}
            height={Math.max(0, fillHeight - 2)}
            fill="url(#fillGrad)"
            rx={2}
          />
        )}

        {/* Minor tick marks */}
        {Array.from({ length: minorTickCount + 1 }, (_, i) => {
          const ratio = i / minorTickCount;
          const y = barrelTop + barrelHeight * (1 - ratio);
          const isMajor = majorTickIndices.includes(i);
          if (isMajor) return null;
          // Medium ticks at 0.05 mL intervals (every 5th minor tick)
          const isMedium = i % 5 === 0;
          return (
            <Line
              key={`minor-${i}`}
              x1={barrelLeft + barrelWidth}
              y1={y}
              x2={barrelLeft + barrelWidth + (isMedium ? 6 : 3)}
              y2={y}
              stroke={isMedium ? '#666' : '#444'}
              strokeWidth={isMedium ? 0.75 : 0.5}
            />
          );
        })}

        {/* Major tick marks with mL labels */}
        {majorTickIndices.map((tickIndex) => {
          const ratio = tickIndex / minorTickCount;
          const y = barrelTop + barrelHeight * (1 - ratio);
          const mlValue = indexToML(tickIndex);
          const label = mlValue === 0 ? '0' : mlValue.toFixed(1);
          return (
            <G key={`major-${tickIndex}`}>
              <Line
                x1={barrelLeft + barrelWidth}
                y1={y}
                x2={barrelLeft + barrelWidth + 10}
                y2={y}
                stroke="#999"
                strokeWidth={1.2}
              />
              {showLabels && (
                <SvgText
                  x={barrelLeft + barrelWidth + 14}
                  y={y + 3.5}
                  fill="#999"
                  fontSize={8}
                  fontWeight="500"
                >
                  {label}
                </SvgText>
              )}
            </G>
          );
        })}

        {/* mL unit label at top */}
        {showLabels && (
          <SvgText
            x={barrelLeft + barrelWidth + 14}
            y={barrelTop - 8}
            fill="#777"
            fontSize={7}
            fontWeight="400"
          >
            mL
          </SvgText>
        )}

        {/* Draw line indicator */}
        {fillPercentage > 0 && (
          <G>
            <Line
              x1={barrelLeft - 12}
              y1={drawLineY}
              x2={barrelLeft + barrelWidth + 10}
              y2={drawLineY}
              stroke={t.colors.success}
              strokeWidth={1.5}
              strokeDasharray="6,3"
            />
            <Circle cx={barrelLeft - 12} cy={drawLineY} r={3} fill={t.colors.success} />
            <SvgText
              x={barrelLeft - 16}
              y={drawLineY + 4}
              fill={t.colors.success}
              fontSize={9}
              fontWeight="bold"
              textAnchor="end"
            >
              {drawAmount.toFixed(2)}
            </SvgText>
          </G>
        )}

        {/* Barrel tip / Luer lock */}
        <Rect
          x={58}
          y={barrelTop + barrelHeight}
          width={16}
          height={12}
          fill="#3A3A3A"
          stroke="#444"
          strokeWidth={1}
          rx={2}
        />

        {/* Needle hub */}
        <Rect
          x={61}
          y={barrelTop + barrelHeight + 12}
          width={10}
          height={8}
          fill="#606060"
          rx={1}
        />

        {/* Needle shaft */}
        <Rect
          x={64}
          y={barrelTop + barrelHeight + 20}
          width={4}
          height={25}
          fill="url(#needleGrad)"
        />

        {/* Needle tip */}
        <Line
          x1={66}
          y1={barrelTop + barrelHeight + 45}
          x2={65}
          y2={barrelTop + barrelHeight + 52}
          stroke="#A0A0A0"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </Svg>

      <View style={styles.info}>
        <Text style={[styles.label, { color: t.colors.textSecondary }]}>
          {syringeSize} mL Tuberculin Syringe
        </Text>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Text style={[styles.value, { color: t.colors.accent }]}>{drawAmount.toFixed(2)}</Text>
          <Text style={[styles.valueUnit, { color: t.colors.accent }]}>mL</Text>
        </Animated.View>
        <Text style={[styles.subValue, { color: t.colors.textSecondary }]}>
          {(drawAmount * 100).toFixed(0)} units
        </Text>
        <Text style={[styles.subValue, { color: t.colors.textMuted }]}>
          {(drawAmount * 1000).toFixed(1)} µL
        </Text>

        {/* Fill percentage bar */}
        <View style={[styles.fillBarContainer, { backgroundColor: t.colors.card }]}>
          <View
            style={[
              styles.fillBar,
              {
                backgroundColor: t.colors.accent,
                width: `${Math.min(100, fillPercentage * 100)}%`,
              },
            ]}
          />
        </View>
        <Text style={[styles.fillLabel, { color: t.colors.textMuted }]}>
          {(fillPercentage * 100).toFixed(1)}% of syringe
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  info: {
    marginLeft: 20,
    alignItems: 'flex-start',
  },
  label: {
    fontSize: 12,
    marginBottom: 8,
  },
  value: {
    fontSize: 36,
    fontWeight: 'bold',
    lineHeight: 40,
  },
  valueUnit: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: -2,
    marginBottom: 8,
  },
  subValue: {
    fontSize: 13,
    marginTop: 2,
  },
  fillBarContainer: {
    width: 100,
    height: 4,
    borderRadius: 2,
    marginTop: 12,
    overflow: 'hidden',
  },
  fillBar: {
    height: '100%',
    borderRadius: 2,
  },
  fillLabel: {
    fontSize: 10,
    marginTop: 4,
  },
});
