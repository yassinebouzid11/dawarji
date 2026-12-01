import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { colors, radius, shadow } from '../theme';

interface Props {
  size?: number;            // outer container size (rounded square)
  iconSize?: number;        // svg width/height inside
  style?: StyleProp<ViewStyle>;
  withShadow?: boolean;
}

/**
 * Brand mark used in the dashboard sidebar — a small truck on an indigo
 * rounded-square background. Recreated 1:1 from the dashboard SVG so the two
 * apps share the same identity.
 */
export const BrandLogo = ({ size = 36, iconSize, style, withShadow = false }: Props) => {
  const isize = iconSize ?? Math.round(size * 0.55);
  return (
    <View
      style={[
        styles.bubble,
        { width: size, height: size, borderRadius: Math.round(size * 0.28) },
        withShadow && shadow.brand,
        style,
      ]}
    >
      <Svg
        width={isize}
        height={isize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Rect x="1" y="3" width="15" height="13" rx="2" />
        <Path d="M16 8h4l3 5v3h-7V8z" />
        <Circle cx="5.5" cy="18.5" r="2.5" />
        <Circle cx="18.5" cy="18.5" r="2.5" />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  bubble: {
    backgroundColor: colors.primary,
    alignItems     : 'center',
    justifyContent : 'center',
    borderRadius   : radius.lg,
  },
});
