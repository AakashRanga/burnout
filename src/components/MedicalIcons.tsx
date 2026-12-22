import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type MedicalIconName =
  | "arrow"
  | "arrowLeft"
  | "award"
  | "bell"
  | "book"
  | "check"
  | "edit"
  | "eye"
  | "eyeOff"
  | "heart"
  | "home"
  | "id"
  | "info"
  | "leaf"
  | "lock"
  | "logout"
  | "mail"
  | "moon"
  | "pause"
  | "play"
  | "plus"
  | "refresh"
  | "shield"
  | "sparkles"
  | "sun"
  | "trash"
  | "trend"
  | "user"
  | "volume"
  | "volumeMute"
  | "warning"
  | "wind";

export function MedicalIcon({
  name,
  size = 20,
  color = "#162436",
  strokeWidth = 1.9,
}: {
  name: MedicalIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "arrow" && (
        <>
          <Path d="M5 12h14" {...common} />
          <Path d="m13 6 6 6-6 6" {...common} />
        </>
      )}
      {name === "arrowLeft" && (
        <>
          <Path d="M19 12H5" {...common} />
          <Path d="m11 6-6 6 6 6" {...common} />
        </>
      )}
      {name === "check" && <Path d="m5 12 4.5 4.5L19 7" {...common} />}
      {name === "leaf" && (
        <>
          <Path d="M20.8 3.2C12.2 3.5 6 7 6 13a6 6 0 0 0 6 6c6 0 9.5-6.2 8.8-15.8Z" {...common} />
          <Path d="M4 21c2.5-6.5 7-10 13-13" {...common} />
        </>
      )}
      {name === "shield" && (
        <>
          <Path d="M12 22s8-3.7 8-10V5l-8-3-8 3v7c0 6.3 8 10 8 10Z" {...common} />
          <Path d="m9 12 2 2 4-4" {...common} />
        </>
      )}
      {name === "heart" && (
        <Path
          d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.6a5.5 5.5 0 0 0 1.1-8.8Z"
          {...common}
        />
      )}
      {name === "wind" && (
        <>
          <Path d="M3 8h10a3 3 0 1 0-3-3" {...common} />
          <Path d="M3 12h16a2 2 0 1 1-2 3" {...common} />
          <Path d="M3 16h8" {...common} />
        </>
      )}
      {name === "home" && (
        <>
          <Path d="m3 11 9-8 9 8" {...common} />
          <Path d="M5 10v11h14V10M9 21v-7h6v7" {...common} />
        </>
      )}
      {name === "trend" && (
        <>
          <Path d="M3 17 9 11l4 4 8-9" {...common} />
          <Path d="M15 6h6v6" {...common} />
        </>
      )}
      {name === "book" && (
        <>
          <Path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5z" {...common} />
          <Path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5z" {...common} />
        </>
      )}
      {name === "user" && (
        <>
          <Circle cx="12" cy="8" r="4" {...common} />
          <Path d="M4 21a8 8 0 0 1 16 0" {...common} />
        </>
      )}
      {name === "id" && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="3" {...common} />
          <Circle cx="9" cy="11" r="2" {...common} />
          <Path d="M6.5 16c.6-1.5 1.4-2 2.5-2s2 .5 2.5 2M14 10h4M14 14h4" {...common} />
        </>
      )}
      {name === "lock" && (
        <>
          <Rect x="4" y="10" width="16" height="11" rx="3" {...common} />
          <Path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" {...common} />
        </>
      )}
      {name === "mail" && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="3" {...common} />
          <Path d="m4 7 8 6 8-6" {...common} />
        </>
      )}
      {name === "eye" && (
        <>
          <Path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" {...common} />
          <Circle cx="12" cy="12" r="2.5" {...common} />
        </>
      )}
      {name === "eyeOff" && (
        <>
          <Path
            d="m3 3 18 18M10.6 6.2A9.3 9.3 0 0 1 12 6c6 0 9.5 6 9.5 6a15.3 15.3 0 0 1-2.1 2.8M6.1 6.1C3.8 7.7 2.5 12 2.5 12s3.5 6 9.5 6a9 9 0 0 0 3.1-.5"
            {...common}
          />
        </>
      )}
      {name === "warning" && (
        <>
          <Path d="M10.3 3.7 2.5 17.2A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.8L13.7 3.7a2 2 0 0 0-3.4 0Z" {...common} />
          <Path d="M12 9v4M12 16.5v.1" {...common} />
        </>
      )}
      {name === "info" && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Path d="M12 11v5M12 8h.01" {...common} />
        </>
      )}
      {name === "logout" && (
        <Path d="M10 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5M14 8l4 4-4 4M9 12h9" {...common} />
      )}
      {name === "plus" && <Path d="M12 5v14M5 12h14" {...common} />}
      {name === "edit" && (
        <>
          <Path d="M12 20h9" {...common} />
          <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" {...common} />
        </>
      )}
      {name === "trash" && (
        <Path d="M4 7h16M9 3h6l1 4H8zM6 7l1 14h10l1-14M10 11v6M14 11v6" {...common} />
      )}
      {name === "moon" && (
        <Path d="M20.5 15.2A8.7 8.7 0 0 1 8.8 3.5 9 9 0 1 0 20.5 15.2Z" {...common} />
      )}
      {name === "sun" && (
        <>
          <Circle cx="12" cy="12" r="4" {...common} />
          <Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...common} />
        </>
      )}
      {name === "bell" && (
        <>
          <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" {...common} />
          <Path d="M13.7 21a2 2 0 0 1-3.4 0" {...common} />
        </>
      )}
      {name === "volume" && (
        <>
          <Path d="M11 5 6 9H2v6h4l5 4V5Z" {...common} />
          <Path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" {...common} />
        </>
      )}
      {name === "volumeMute" && (
        <>
          <Path d="M11 5 6 9H2v6h4l5 4V5Z" {...common} />
          <Path d="m22 9-6 6M16 9l6 6" {...common} />
        </>
      )}
      {name === "play" && <Path d="M7 5v14l12-7-12-7Z" fill={color} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />}
      {name === "pause" && (
        <>
          <Rect x="6" y="5" width="4" height="14" rx="1.2" fill={color} />
          <Rect x="14" y="5" width="4" height="14" rx="1.2" fill={color} />
        </>
      )}
      {name === "sparkles" && (
        <>
          <Path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3Z" {...common} />
          <Path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" {...common} />
        </>
      )}
      {name === "refresh" && (
        <>
          <Path d="M3 12a9 9 0 0 1 15-6.7L21 8" {...common} />
          <Path d="M21 3v5h-5" {...common} />
          <Path d="M21 12a9 9 0 0 1-15 6.7L3 16" {...common} />
        </>
      )}
      {name === "award" && (
        <>
          <Circle cx="12" cy="9" r="6" {...common} />
          <Path d="m9 14-1 7 4-2 4 2-1-7" {...common} />
        </>
      )}
    </Svg>
  );
}
