import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Line, Text as SvgText, G } from 'react-native-svg';
import { theme } from '../utils/theme';

interface SyringeVisualProps {
  syringeSize: 0.5 | 1; // mL
  drawAmount: number; // in mL
  showUnits?: boolean;
}

export const SyringeVisual: React.FC<SyringeVisualProps> = ({
  syringeSize,
  drawAmount,
  showUnits = true,
}) => {
  const totalUnits = syringeSize === 0.5 ? 50 : 100;
  const drawUnits = Math.round((drawAmount / syringeSize) * totalUnits);
  const fillPercentage = Math.min(1, drawAmount / syringeSize);
  
  const svgHeight = 280;
  const syringeHeight = 200;
  const syringeWidth = 60;
  const startY = 40;
  const fillHeight = syringeHeight * fillPercentage;
  
  return (
    <View style={styles.container}>
      <Svg height={svgHeight} width={120}>
        {/* Syringe body */}
        <Rect
          x={30}
          y={startY}
          width={syringeWidth}
          height={syringeHeight}
          fill={theme.colors.card}
          stroke={theme.colors.border}
          strokeWidth={2}
          rx={4}
        />
        
        {/* Fill level */}
        <Rect
          x={32}
          y={startY + syringeHeight - fillHeight + 2}
          width={syringeWidth - 4}
          height={Math.max(0, fillHeight - 4)}
          fill={theme.colors.accent}
          opacity={0.6}
          rx={2}
        />
        
        {/* Draw line indicator */}
        {fillPercentage > 0 && (
          <G>
            <Line
              x1={20}
              y1={startY + syringeHeight - fillHeight}
              x2={100}
              y2={startY + syringeHeight - fillHeight}
              stroke={theme.colors.success}
              strokeWidth={2}
              strokeDasharray="4,2"
            />
            <SvgText
              x={105}
              y={startY + syringeHeight - fillHeight + 4}
              fill={theme.colors.success}
              fontSize={12}
              fontWeight="bold"
            >
              {drawUnits}u
            </SvgText>
          </G>
        )}
        
        {/* Tick marks */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => (
          <G key={index}>
            <Line
              x1={90}
              y1={startY + syringeHeight * (1 - ratio)}
              x2={95}
              y2={startY + syringeHeight * (1 - ratio)}
              stroke={theme.colors.textSecondary}
              strokeWidth={1}
            />
            {showUnits && (
              <SvgText
                x={98}
                y={startY + syringeHeight * (1 - ratio) + 4}
                fill={theme.colors.textSecondary}
                fontSize={9}
              >
                {Math.round(ratio * totalUnits)}
              </SvgText>
            )}
          </G>
        ))}
        
        {/* Plunger */}
        <Rect
          x={35}
          y={startY - 30}
          width={50}
          height={30}
          fill={theme.colors.cardElevated}
          stroke={theme.colors.border}
          strokeWidth={1}
          rx={2}
        />
        <Rect
          x={55}
          y={startY - 35}
          width={10}
          height={10}
          fill={theme.colors.cardElevated}
          stroke={theme.colors.border}
          strokeWidth={1}
        />
        
        {/* Needle */}
        <Rect
          x={57}
          y={startY + syringeHeight}
          width={6}
          height={30}
          fill={theme.colors.textSecondary}
        />
        <Rect
          x={58}
          y={startY + syringeHeight + 30}
          width={4}
          height={15}
          fill={theme.colors.textSecondary}
        />
      </Svg>
      
      <View style={styles.info}>
        <Text style={styles.label}>{syringeSize} mL Syringe</Text>
        <Text style={styles.value}>{drawUnits} units</Text>
        <Text style={styles.subValue}>{(drawAmount * 1000).toFixed(1)} µL</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
  },
  info: {
    marginLeft: theme.spacing.lg,
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.xs,
  },
  value: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  subValue: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
  },
});
