import * as VideoThumbnails from "expo-video-thumbnails";
import { useEffect, useState } from "react";
import { Image, type ImageStyle } from "expo-image";
import type { StyleProp } from "react-native";
import { mediaPath, mediaUrl, posterUrl } from "./api";
import { imagePosition } from "./focal";
import { useTheme } from "./theme";

export function RecipeThumb({
  uri,
  video = false,
  style,
  focalX,
  focalY,
}: {
  uri: string;
  video?: boolean;
  style?: StyleProp<ImageStyle>;
  focalX?: number;
  focalY?: number;
}) {
  const { colors } = useTheme();
  const remote = mediaUrl(uri);
  const poster = video && mediaPath(uri).startsWith("/api/media/") ? posterUrl(uri) || remote : remote;
  const [src, setSrc] = useState(poster);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(poster);
    setFailed(false);
  }, [poster]);

  useEffect(() => {
    if (!failed || !video) return;
    let cancel = false;
    VideoThumbnails.getThumbnailAsync(remote, { time: 100 })
      .then((result) => {
        if (!cancel) setSrc(result.uri);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [failed, remote, video]);

  return (
    <Image
      source={{ uri: failed && src === poster ? remote : src }}
      style={[{ backgroundColor: colors.chip }, style]}
      contentFit="cover"
      contentPosition={focalX == null && focalY == null ? "center" : imagePosition(focalX, focalY)}
      onError={() => setFailed(true)}
    />
  );
}
