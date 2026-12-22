import React, { useEffect, useState } from "react";
import { Animated, Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

export type MuscleGroupKey = "hands" | "shoulders" | "face" | "chest" | "legs";

const FRAME_SEQUENCES: Record<MuscleGroupKey, ImageSourcePropType[]> = {
  hands: [
    require("../../assets/jpmr/frames/hands_0.jpg"),
    require("../../assets/jpmr/frames/hands_1.jpg"),
    require("../../assets/jpmr/frames/hands_2.jpg"),
    require("../../assets/jpmr/frames/hands_3.jpg"),
    require("../../assets/jpmr/frames/hands_4.jpg"),
    require("../../assets/jpmr/frames/hands_5.jpg"),
    require("../../assets/jpmr/frames/hands_6.jpg"),
    require("../../assets/jpmr/frames/hands_7.jpg"),
    require("../../assets/jpmr/frames/hands_8.jpg"),
  ],
  shoulders: [
    require("../../assets/jpmr/frames/shoulders_0.jpg"),
    require("../../assets/jpmr/frames/shoulders_1.jpg"),
    require("../../assets/jpmr/frames/shoulders_2.jpg"),
    require("../../assets/jpmr/frames/shoulders_3.jpg"),
    require("../../assets/jpmr/frames/shoulders_4.jpg"),
    require("../../assets/jpmr/frames/shoulders_5.jpg"),
    require("../../assets/jpmr/frames/shoulders_6.jpg"),
    require("../../assets/jpmr/frames/shoulders_7.jpg"),
    require("../../assets/jpmr/frames/shoulders_8.jpg"),
  ],
  face: [
    require("../../assets/jpmr/frames/face_0.jpg"),
    require("../../assets/jpmr/frames/face_1.jpg"),
    require("../../assets/jpmr/frames/face_2.jpg"),
    require("../../assets/jpmr/frames/face_3.jpg"),
    require("../../assets/jpmr/frames/face_4.jpg"),
    require("../../assets/jpmr/frames/face_5.jpg"),
    require("../../assets/jpmr/frames/face_6.jpg"),
    require("../../assets/jpmr/frames/face_7.jpg"),
    require("../../assets/jpmr/frames/face_8.jpg"),
  ],
  chest: [
    require("../../assets/jpmr/frames/chest_0.jpg"),
    require("../../assets/jpmr/frames/chest_1.jpg"),
    require("../../assets/jpmr/frames/chest_2.jpg"),
    require("../../assets/jpmr/frames/chest_3.jpg"),
    require("../../assets/jpmr/frames/chest_4.jpg"),
    require("../../assets/jpmr/frames/chest_5.jpg"),
    require("../../assets/jpmr/frames/chest_6.jpg"),
    require("../../assets/jpmr/frames/chest_7.jpg"),
    require("../../assets/jpmr/frames/chest_8.jpg"),
  ],
  legs: [
    require("../../assets/jpmr/frames/legs_0.jpg"),
    require("../../assets/jpmr/frames/legs_1.jpg"),
    require("../../assets/jpmr/frames/legs_2.jpg"),
    require("../../assets/jpmr/frames/legs_3.jpg"),
    require("../../assets/jpmr/frames/legs_4.jpg"),
    require("../../assets/jpmr/frames/legs_5.jpg"),
    require("../../assets/jpmr/frames/legs_6.jpg"),
    require("../../assets/jpmr/frames/legs_7.jpg"),
    require("../../assets/jpmr/frames/legs_8.jpg"),
  ],
};

/**
 * Pure, unobstructed full-view 3D anatomical animation viewport.
 * Zero text overlays on or around the avatar so every hand, shoulder, face, chest,
 * and foot movement is completely visible.
 */
export function JPMRHybridStudio({
  groupKey,
  mode,
  paused,
  tensionAnim,
}: {
  groupKey: MuscleGroupKey;
  mode: "tense" | "release";
  paused: boolean;
  tensionAnim: Animated.Value;
}) {
  const [frameIdx, setFrameIdx] = useState(0);
  const frames = FRAME_SEQUENCES[groupKey];
  const borderColor = paused ? COLORS.border : mode === "tense" ? COLORS.coralBorder : COLORS.mintBorder;

  useEffect(() => {
    const sub = tensionAnim.addListener(({ value }) => {
      const idx = Math.min(8, Math.max(0, Math.round(value * 8)));
      setFrameIdx((prev) => (prev !== idx ? idx : prev));
    });
    return () => tensionAnim.removeListener(sub);
  }, [tensionAnim]);

  return (
    <View style={[styles.centerStage, { borderColor }]}>
      {frames.map((src, idx) => (
        <Image
          key={`${groupKey}-${idx}`}
          source={src}
          fadeDuration={0}
          resizeMode="contain"
          style={[
            styles.frameImage,
            {
              opacity: idx === frameIdx ? 1 : 0,
              zIndex: idx === frameIdx ? 2 : 1,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centerStage: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#FFFFFF",
    borderRadius: RADII.xl,
    overflow: "hidden",
    position: "relative",
    borderWidth: 2,
    ...SHADOWS.soft,
  },
  frameImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
});
