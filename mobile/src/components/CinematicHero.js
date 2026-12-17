import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";

import { spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

const HERO_IMAGE = require("../../assets/welcome-clinic-hero.jpg");

export function CinematicHero({
  eyebrow,
  tagline,
  accentTagline,
  description,
  topContent,
  renderActions,
  onContinue,
}) {
  const { width, height } = useWindowDimensions();
  const styles = createStyles(width, height);
  const [leaving, setLeaving] = useState(false);
  const [imageError, setImageError] = useState(false);
  const leavingRef = useRef(false);
  const callbackRef = useRef(onContinue);
  const heroProgress = useRef(new Animated.Value(0)).current;
  const actionProgress = useRef(new Animated.Value(0)).current;
  const ambientProgress = useRef(new Animated.Value(0)).current;
  const exitProgress = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      exitProgress.stopAnimation();
      exitProgress.setValue(0);
      leavingRef.current = false;
      setLeaving(false);
    }, [exitProgress]),
  );

  useEffect(() => {
    callbackRef.current = onContinue;
  }, [onContinue]);

  useEffect(() => {
    const entrance = Animated.sequence([
      Animated.timing(heroProgress, {
        toValue: 1,
        duration: 760,
        useNativeDriver: true,
      }),
      Animated.timing(actionProgress, {
        toValue: 1,
        duration: 520,
        useNativeDriver: true,
      }),
    ]);

    const ambient = Animated.loop(
      Animated.sequence([
        Animated.timing(ambientProgress, {
          toValue: 1,
          duration: 4200,
          useNativeDriver: true,
        }),
        Animated.timing(ambientProgress, {
          toValue: 0,
          duration: 4200,
          useNativeDriver: true,
        }),
      ]),
    );

    entrance.start();
    ambient.start();

    return () => {
      entrance.stop();
      ambient.stop();
    };
  }, [actionProgress, ambientProgress, heroProgress]);

  const handleContinue = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);

    Animated.timing(exitProgress, {
      toValue: 1,
      duration: 330,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) callbackRef.current?.();
    });
  };

  const backgroundScale = ambientProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1.06, 1.13],
  });
  const backgroundX = ambientProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 8],
  });
  const backgroundY = ambientProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [4, -4],
  });
  const headlineY = heroProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const headlineScale = heroProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });
  const actionY = actionProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });
  const exitY = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -24],
  });
  const exitScale = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.98],
  });
  return (
    <View style={styles.root}>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.scene, { opacity: exitProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: exitY }, { scale: exitScale }] }]}
      >
        {imageError ? (
          <LinearGradient
            colors={["#1b2d3f", "#111111"]}
            style={styles.fallbackBackground}
          />
        ) : (
          <Animated.Image
            accessible={false}
            onError={() => setImageError(true)}
            resizeMode="cover"
            source={HERO_IMAGE}
            style={[styles.backgroundImage, { transform: [{ translateX: backgroundX }, { translateY: backgroundY }, { scale: backgroundScale }] }]}
          />
        )}
        <LinearGradient
          colors={["rgba(0, 0, 0, 0.08)", "rgba(0, 0, 0, 0.12)", "rgba(0, 0, 0, 0.68)", "#111111"]}
          locations={[0, 0.42, 0.72, 1]}
          pointerEvents="none"
          style={styles.backgroundScrim}
        />
        <View pointerEvents="none" style={styles.contrastOverlay} />
        <Animated.View style={[styles.topLayer, { opacity: heroProgress, transform: [{ translateY: headlineY }] }]}>
          {topContent}
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.headline, { opacity: heroProgress, transform: [{ translateY: headlineY }, { scale: headlineScale }] }]}
        >
          {eyebrow ? <AppText style={styles.eyebrow}>{eyebrow}</AppText> : null}
          <AppText style={styles.headlineLine}>{tagline}</AppText>
          {accentTagline ? <AppText style={styles.headlineAccent}>{accentTagline}</AppText> : null}
          {description ? <AppText style={styles.description}>{description}</AppText> : null}
        </Animated.View>

        <Animated.View
          style={[styles.actionLayer, { opacity: actionProgress, transform: [{ translateY: actionY }] }]}
        >
          {renderActions?.({ onContinue: handleContinue, leaving })}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const createStyles = (width, height) => {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: "#111111" },
    scene: { flex: 1, overflow: "hidden" },
    backgroundImage: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
    fallbackBackground: { ...StyleSheet.absoluteFillObject },
    backgroundScrim: { ...StyleSheet.absoluteFillObject },
    contrastOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0, 0, 0, 0.58)",
      zIndex: 2,
    },
    colorWash: { ...StyleSheet.absoluteFillObject, opacity: 0.72 },
    grid: { ...StyleSheet.absoluteFillObject, opacity: 0.22 },
    gridLineVertical: {
      position: "absolute",
      top: 0,
      bottom: 0,
      width: 1,
      backgroundColor: "rgba(179, 216, 255, 0.22)",
    },
    gridLineHorizontal: {
      position: "absolute",
      left: 0,
      right: 0,
      height: 1,
      backgroundColor: "rgba(179, 216, 255, 0.2)",
    },
    orb: {
      position: "absolute",
      width: width * 0.85,
      height: width * 0.85,
      borderRadius: width,
      right: -width * 0.38,
      top: height * 0.08,
      backgroundColor: "rgba(49, 109, 212, 0.18)",
      shadowColor: "#6CB5FF",
      shadowOpacity: 0.24,
      shadowRadius: 70,
    },
    topLayer: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20 },
    headline: {
      position: "absolute",
      top: height < 720 ? height * 0.5 : height * 0.57,
      left: spacing.lg,
      right: spacing.lg,
      alignItems: "flex-start",
      zIndex: 10,
    },
    eyebrow: {
      color: "rgba(224, 239, 255, 0.68)",
      fontFamily: typography.family.bodyBold,
      fontSize: 10,
      letterSpacing: 2.2,
      marginBottom: spacing.sm,
    },
    headlineLine: {
      color: "#F7FAFF",
      fontFamily: typography.family.display,
      maxWidth: 230,
      fontSize: width < 380 ? 34 : 36,
      lineHeight: width < 380 ? 38 : 41,
      letterSpacing: -1.2,
      textAlign: "left",
      textShadowColor: "rgba(0,0,0,0.4)",
      textShadowOffset: { width: 0, height: 8 },
      textShadowRadius: 22,
    },
    headlineAccent: {
      color: "#F4C1A5",
      fontFamily: typography.family.display,
      maxWidth: 260,
      fontSize: width < 380 ? 34 : 36,
      lineHeight: width < 380 ? 38 : 41,
      letterSpacing: -1.2,
      textAlign: "left",
      textShadowColor: "rgba(0,0,0,0.38)",
      textShadowOffset: { width: 0, height: 4 },
      textShadowRadius: 14,
    },
    description: {
      maxWidth: 310,
      marginTop: spacing.sm,
      color: "rgba(247,250,255,0.78)",
      fontSize: 16,
      lineHeight: 22,
      textAlign: "left",
    },
    actionLayer: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 30 },
  });
};
