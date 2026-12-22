import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from "react-native-svg";

/**
 * A round progress ring (0..1) with a gradient stroke and rounded ends. The arc slides to a new
 * value; children sit in the middle.
 */
export default function ProgressRing({ size = 120, stroke = 10, value = 0, colors = ["#f6e2ae", "#a27d34"], track = "#f7efdc", children, style }) {
  const target = Math.max(0, Math.min(1, Number(value) || 0));
  const anim = useRef(new Animated.Value(target)).current;
  const [shown, setShown] = useState(target);
  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(v));
    Animated.timing(anim, { toValue: target, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [anim, target]);

  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const id = useRef(`ring${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <View style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {shown > 0.002 && (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} fill="none"
            strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - shown)} />
        )}
      </Svg>
      {children}
    </View>
  );
}
