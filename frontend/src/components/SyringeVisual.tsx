import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Rect, Line, Text as SvgText, G, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { useTheme } from '../utils/theme';

interface SyringeVisualProps {
  syringeSize: 0.5 | 1;
  drawAmount: number; // in mL
  showUnits?: boolean;
}

export const SyringeVisual: React.FC<SyringeVisualProps> = ({
  syringeSize,
  drawAmount,
  showUnits = true,
}) => {
  const t = useTheme();
  const totalUnits = syringeSize === 0.5 ? 50 : 100;
  const drawUnits = Math.round((drawAmount / syringeSize) * totalUnits);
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
  const barrelLeft = 34;
  const fillHeight = barrelHeight * fillPercentage;
  const drawLineY = barrelTop + barrelHeight - fillHeight;

  // Generate tick marks
  const majorTicks = syringeSize === 0.5 ? [0, 10, 20, 30, 40, 50] : [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const minorTickCount = syringeSize === 0.5 ? 50 : 100;

  return (
    <View style={styles.container}>
      <Svg height={svgHeight} width={130} viewBox="0 0 130 300">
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
        <Rect x={56} y={5} width={8} height={barrelTop - 10} fill="#404040" rx={2} />

        {/* Plunger flange */}
        <Rect x={40} y={2} width={40} height={8} fill="#505050" rx={3} stroke="#606060" strokeWidth={0.5} />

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
          const isMajor = majorTicks.includes(i);
          if (isMajor) return null;
          return (
            <Line
              key={`minor-${i}`}
              x1={barrelLeft + barrelWidth}
              y1={y}
              x2={barrelLeft + barrelWidth + 4}
              y2={y}
              stroke="#555"
              strokeWidth={0.5}
            />
          );
        })}

        {/* Major tick marks with labels */}
        {majorTicks.map((units, index) => {
          const ratio = units / totalUnits;
          const y = barrelTop + barrelHeight * (1 - ratio);
          return (
            <G key={`major-${index}`}>
              <Line
                x1={barrelLeft + barrelWidth}
                y1={y}
                x2={barrelLeft + barrelWidth + 8}
                y2={y}
                stroke="#888"
                strokeWidth={1}
              />
              {showUnits && (
                <SvgText
                  x={barrelLeft + barrelWidth + 12}
                  y={y + 3.5}
                  fill="#888"
                  fontSize={8}
                  fontWeight="400"
                >
                  {units}
                </SvgText>
              )}
            </G>
          );
        })}

        {/* Draw line indicator */}
        {fillPercentage > 0 && (
          <G>
            <Line
              x1={barrelLeft - 10}
              y1={drawLineY}
              x2={barrelLeft + barrelWidth + 8}
              y2={drawLineY}
              stroke={t.colors.success}
              strokeWidth={1.5}
              strokeDasharray="6,3"
            />
            <Circle cx={barrelLeft - 10} cy={drawLineY} r={3} fill={t.colors.success} />
            <SvgText
              x={barrelLeft - 14}
              y={drawLineY + 4}
              fill={t.colors.success}
              fontSize={10}
              fontWeight="bold"
              textAnchor="end"
            >
              {drawUnits}u
            </SvgText>
          </G>
        )}

        {/* Barrel tip / Luer lock */}
        <Rect
          x={52}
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
          x={55}
          y={barrelTop + barrelHeight + 12}
          width={10}
          height={8}
          fill="#606060"
          rx={1}
        />

        {/* Needle shaft */}
        <Rect
          x={58}
          y={barrelTop + barrelHeight + 20}
          width={4}
          height={25}
          fill="url(#needleGrad)"
        />

        {/* Needle tip */}
        <Line
          x1={60}
          y1={barrelTop + barrelHeight + 45}
          x2={59}
          y2={barrelTop + barrelHeight + 52}
          stroke="#A0A0A0"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </Svg>

      <View style={styles.info}>
        <Text style={[styles.label, { color: t.colors.textSecondary }]}>{syringeSize} mL Syringe</Text>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Text style={[styles.value, { color: t.colors.accent }]}>{drawUnits}</Text>
          <Text style={[styles.valueUnit, { color: t.colors.accent }]}>units</Text>
        </Animated.View>
        <Text style={[styles.subValue, { color: t.colors.textSecondary }]}>
          {(drawAmount * 1000).toFixed(1)} uL
        </Text>
        <Text style={[styles.subValue, { color: t.colors.textMuted }]}>
          {drawAmount.toFixed(4)} mL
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
