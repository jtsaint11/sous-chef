import { Image } from "expo-image";
import { VideoView, type VideoPlayer } from "expo-video";
import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { coverShift, imagePosition } from "./focal";

export function FramedCover({
  player,
  poster,
  showPoster,
  focalX = 50,
  focalY = 50,
  framed,
  onFirstFrame,
  style,
}: {
  player: VideoPlayer;
  poster?: string;
  showPoster?: boolean;
  focalX?: number;
  focalY?: number;
  framed: boolean;
  onFirstFrame?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const size = player.videoTrack?.size;
  const shift = framed ? coverShift(focalX, focalY, box.w, box.h, size?.width ?? 0, size?.height ?? 0) : { dx: 0, dy: 0 };

  return (
    <View
      style={[StyleSheet.absoluteFill, style]}
      onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })}
    >
      {poster && showPoster ? (
        <Image
          source={{ uri: poster }}
          style={StyleSheet.absoluteFill}
          contentFit={framed ? "cover" : "contain"}
          contentPosition={framed ? imagePosition(focalX, focalY) : "center"}
          pointerEvents="none"
        />
      ) : null}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={framed ? "cover" : "contain"}
        contentPosition={framed ? shift : undefined}
        nativeControls={false}
        onFirstFrameRender={onFirstFrame}
      />
    </View>
  );
}
