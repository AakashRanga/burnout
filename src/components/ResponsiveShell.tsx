import React, { ReactNode } from "react";
import { ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useResponsive } from "@/hooks/useResponsive";
import { COLORS } from "@/theme/tokens";

export function ResponsiveShell({
  children,
  scroll = true,
  maxWidth,
  backgroundColor = COLORS.canvas,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  maxWidth?: number;
  backgroundColor?: string;
  contentStyle?: ViewStyle;
}) {
  const { horizontalPadding, contentMaxWidth } = useResponsive();
  const resolvedMax = maxWidth ?? contentMaxWidth;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor }]}>
      <View pointerEvents="none" style={styles.decorTop} />
      <View pointerEvents="none" style={styles.decorBottom} />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
            contentStyle,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.inner, { maxWidth: resolvedMax }]}>{children}</View>
        </ScrollView>
      ) : (
        <View
          style={[
            styles.nonScroll,
            { paddingHorizontal: horizontalPadding },
            contentStyle,
          ]}
        >
          <View style={[styles.inner, { maxWidth: resolvedMax, flex: 1 }]}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  decorTop: {
    position: "absolute",
    top: -180,
    right: -140,
    width: 340,
    height: 340,
    borderRadius: 170,
    borderWidth: 46,
    borderColor: "rgba(42, 123, 118, 0.05)",
  },
  decorBottom: {
    position: "absolute",
    bottom: -150,
    left: -120,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(224, 122, 95, 0.045)",
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: 18,
    alignItems: "center",
  },
  nonScroll: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  inner: {
    width: "100%",
    alignSelf: "center",
  },
});
