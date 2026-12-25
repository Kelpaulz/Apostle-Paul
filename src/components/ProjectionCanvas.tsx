"use client";

import React from "react";
import { getThemePreset } from "@/data/themes";
import { formatCountdown } from "@/lib/sync";
import { ResolvedImage, ResolvedVideo } from "@/lib/useResolvedMediaUrl";
import type {
  AlertBannerState,
  CountdownState,
  DisplaySettings,
  PanicMode,
  ProjectedSlide,
  RichSlideLayout,
} from "@/types/presenter";
import { LiveBackdropEffect } from "./LiveBackdropEffect";

interface ProjectionCanvasProps {
  slide: ProjectedSlide | null;
  panicMode: PanicMode;
  display: DisplaySettings;
  countdown: CountdownState;
  alert: AlertBannerState;
  className?: string;
}

function getDynamicFontCqw(
  text: string,
  hasSecondary: boolean,
  hasHeading: boolean,
  scale: number
): number {
  const len = text.length;
  const lines = text.split("\n").length;

  let base = 4.2;
  if (hasSecondary) {
    if (len > 220) base = 2.45;
    else if (len > 140) base = 2.8;
    else base = 3.15;
  } else if (len > 360 || lines > 8) {
    base = 2.6;
  } else if (len > 240 || lines > 6) {
    base = 3.05;
  } else if (len > 150 || lines > 4) {
    base = 3.55;
  } else if (len < 45 && lines <= 2 && !hasHeading) {
    base = 5.1;
  }

  return Number((base * scale).toFixed(2));
}

function RichDesignSlideView({
  layout,
  alert,
  countdown,
  slideKey,
  transitionClass,
}: {
  layout: RichSlideLayout;
  alert: AlertBannerState;
  countdown: CountdownState;
  slideKey: string;
  transitionClass: string;
}) {
  const widthPt = layout.slideWidthPt || 960;

  return (
    <div
      key={slideKey}
      className={`relative w-full h-full overflow-hidden select-none ${transitionClass}`}
      style={{
        containerType: "size",
        background: layout.backgroundCss ?? "#ffffff",
      }}
    >
      {layout.backgroundImageUrl && (
        <ResolvedImage
          src={layout.backgroundImageUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {layout.elements.map((el) => {
        const alignClass =
          el.verticalAlign === "middle"
            ? "justify-center"
            : el.verticalAlign === "bottom"
              ? "justify-end"
              : "justify-start";

        return (
          <div
            key={el.id}
            className={`absolute overflow-hidden flex flex-col ${alignClass}`}
            style={{
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              background: el.backgroundCss,
              border:
                el.borderColor && el.borderWidthPx
                  ? `${el.borderWidthPx}px solid ${el.borderColor}`
                  : undefined,
              borderRadius: el.borderRadiusPx
                ? `${el.borderRadiusPx}px`
                : undefined,
              opacity: el.opacity,
              padding: el.paragraphs ? "0.6cqh 0.8cqw" : undefined,
            }}
          >
            {el.kind === "image" && el.imageUrl && (
              <ResolvedImage
                src={el.imageUrl}
                alt=""
                className={`w-full h-full ${
                  el.objectFit === "cover" ? "object-cover" : "object-contain"
                }`}
              />
            )}

            {el.paragraphs && (
              <div className="w-full space-y-[0.7cqh]">
                {el.paragraphs.map((para, pIdx) => (
                  <p
                    key={pIdx}
                    className="leading-[1.24] whitespace-pre-wrap break-words"
                    style={{
                      textAlign: para.align ?? "left",
                      background: para.backgroundCss,
                      padding: para.backgroundCss
                        ? "0.4cqh 0.8cqw"
                        : undefined,
                      borderRadius: para.backgroundCss ? "4px" : undefined,
                    }}
                  >
                    {para.bullet && (
                      <span
                        className="mr-[0.6cqw]"
                        style={{
                          fontSize: `${(((para.runs[0]?.fontSizePt ?? 20) / widthPt) * 100).toFixed(2)}cqw`,
                          color: para.runs[0]?.color ?? "#111827",
                        }}
                      >
                        •
                      </span>
                    )}
                    {para.runs.map((run, rIdx) => {
                      const pt = run.fontSizePt ?? 20;
                      const sizeCqw = ((pt / widthPt) * 100).toFixed(2);
                      return (
                        <span
                          key={rIdx}
                          style={{
                            fontSize: `${sizeCqw}cqw`,
                            fontWeight: run.bold ? 700 : 400,
                            fontStyle: run.italic ? "italic" : "normal",
                            textDecoration: run.underline
                              ? "underline"
                              : "none",
                            color: run.color ?? "#111827",
                            fontFamily: run.fontFamily || undefined,
                          }}
                        >
                          {run.text}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {countdown.active && countdown.showOnProjector && (
        <div
          className="absolute top-[3.5cqh] right-[4cqw] z-20 px-[1.5cqw] py-[0.5cqh] rounded-full border backdrop-blur-md font-mono font-semibold"
          style={{
            fontSize: "1.65cqw",
            color: "#fbbf24",
            borderColor: "rgba(255,255,255,0.22)",
            backgroundColor: "rgba(2, 6, 23, 0.65)",
          }}
        >
          {countdown.label ? `${countdown.label} · ` : ""}
          {formatCountdown(countdown.remainingSeconds)}
        </div>
      )}

      {alert.active && alert.message.trim() && (
        <div className="absolute bottom-[4cqh] inset-x-0 z-20 flex justify-center px-[4cqw]">
          <div
            className={`px-[2.4cqw] py-[1cqh] rounded-xl border font-sans font-semibold tracking-wide backdrop-blur-md shadow-lg ${
              alert.tone === "urgent"
                ? "bg-amber-500/95 text-slate-950 border-amber-300"
                : "bg-neutral-900/90 text-white border-white/20"
            }`}
            style={{ fontSize: "1.85cqw" }}
          >
            {alert.message}
          </div>
        </div>
      )}
    </div>
  );
}

export function ProjectionCanvas({
  slide,
  panicMode,
  display,
  countdown,
  alert,
  className = "",
}: ProjectionCanvasProps) {
  const theme = getThemePreset(
    slide?.themeOverrideId ?? display.themeId,
    display.customThemes
  );
  const customImg =
    slide?.imageUrl ||
    (theme.backgroundStyle === "image"
      ? theme.mediaUrl || display.customBackgroundUrl
      : "");
  const customVideo =
    !slide?.imageUrl && theme.backgroundStyle === "video"
      ? theme.mediaUrl || ""
      : "";

  const fontClass =
    theme.fontFamily === "serif"
      ? "font-serif"
      : theme.fontFamily === "display"
        ? "font-display"
        : "font-sans";

  const effectiveLogoMode = panicMode === "logo" || (!slide && panicMode === "none");
  const isClear = panicMode === "clear";
  const isBlackout = panicMode === "black";

  const transitionStyle = display.transitionStyle ?? "fade";
  const transitionClass =
    transitionStyle === "none"
      ? ""
      : transitionStyle === "slide"
        ? "animate-slide-in"
        : "animate-fade-in";

  // When an imported .pptx / .docx slide preserves its own design and no panic/theme override is forced, render its exact layout
  if (
    !isClear &&
    !effectiveLogoMode &&
    slide?.richLayout &&
    !slide.themeOverrideId
  ) {
    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <RichDesignSlideView
          layout={slide.richLayout}
          alert={alert}
          countdown={countdown}
          slideKey={slide.id}
          transitionClass={transitionClass}
        />
        <div
          className={`absolute inset-0 z-40 bg-black pointer-events-none transition-opacity duration-300 ${
            isBlackout ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    );
  }

  const textShadowStyle = theme.textShadow
    ? "0 0.25cqw 1.2cqw rgba(0, 0, 0, 0.72), 0 0.1cqw 0.3cqw rgba(0, 0, 0, 0.9)"
    : undefined;

  const mainText = slide?.text ?? "";
  const dynamicSize = getDynamicFontCqw(
    mainText,
    Boolean(slide?.secondaryText),
    Boolean(slide?.heading),
    display.fontScale
  );

  const safeMargin =
    typeof display.safeMarginPercent === "number"
      ? Math.max(0, Math.min(8, display.safeMarginPercent))
      : display.overscanPadding
        ? 5
        : 2.5;
  const effectiveScrim =
    typeof display.scrimOpacity === "number"
      ? Math.max(0, Math.min(0.85, display.scrimOpacity))
      : theme.scrimOpacity ?? 0.25;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${fontClass} ${className}`}
      style={{
        containerType: "size",
        background: theme.backgroundCss,
        color: theme.textColor,
      }}
    >
      {!customImg && !customVideo && (
        <LiveBackdropEffect
          effect={
            theme.liveEffect ??
            (theme.backgroundStyle === "aurora" ? "aurora" : "none")
          }
          accentColor={theme.accentColor}
        />
      )}

      {customVideo && (
        <>
          <ResolvedVideo
            src={customVideo}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: `rgba(2, 6, 23, ${effectiveScrim})`,
            }}
          />
        </>
      )}

      {customImg && (
        <>
          <ResolvedImage
            src={customImg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: `rgba(2, 6, 23, ${effectiveScrim})`,
            }}
          />
        </>
      )}

      {!customImg && !customVideo && effectiveScrim > 0.2 && theme.backgroundCss !== "#000000" && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${((effectiveScrim - 0.15) * 0.7).toFixed(2)})`,
          }}
        />
      )}

      <div
        className="relative z-10 flex flex-col justify-between w-full h-full"
        style={{
          padding: `${safeMargin}cqh ${safeMargin * 1.25}cqw`,
        }}
      >
        <div className="flex items-start justify-between gap-[2cqw] min-h-[4cqh]">
          {!isClear && !effectiveLogoMode && slide?.reference ? (
            <div
              className="px-[1.6cqw] py-[0.55cqh] rounded-full border backdrop-blur-sm font-sans font-semibold tracking-wide"
              style={{
                fontSize: "1.65cqw",
                color: theme.accentColor,
                borderColor: "rgba(255,255,255,0.16)",
                backgroundColor: "rgba(2, 6, 23, 0.35)",
              }}
            >
              {slide.reference}
            </div>
          ) : (
            <div />
          )}

          {!isClear &&
            !effectiveLogoMode &&
            countdown.active &&
            countdown.showOnProjector && (
              <div
                className="px-[1.5cqw] py-[0.5cqh] rounded-full border backdrop-blur-md font-mono font-semibold"
                style={{
                  fontSize: "1.65cqw",
                  color: theme.accentColor,
                  borderColor: "rgba(255,255,255,0.18)",
                  backgroundColor: "rgba(2, 6, 23, 0.45)",
                }}
              >
                {countdown.label ? `${countdown.label} · ` : ""}
                {formatCountdown(countdown.remainingSeconds)}
              </div>
            )}
        </div>

        {!isClear && (
          <div
            key={effectiveLogoMode ? "logo-view" : slide?.id ?? "empty"}
            className={`flex-1 flex flex-col justify-center ${transitionClass} ${
              display.textAlign === "center"
                ? "items-center text-center"
                : "items-start text-left"
            }`}
          >
            {effectiveLogoMode ? (
              <div className="flex flex-col items-center text-center max-w-[82cqw]">
                {display.customLogoUrl ? (
                  <div className="mb-[2.4cqh] flex items-center justify-center rounded-2xl overflow-hidden max-w-[14cqw] max-h-[14cqh]">
                    <ResolvedImage
                      src={display.customLogoUrl}
                      alt="Church Logo"
                      className="max-w-full max-h-[14cqh] object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="mb-[2.4cqh] flex items-center justify-center rounded-2xl border font-sans font-extrabold"
                    style={{
                      width: "7cqw",
                      height: "7cqw",
                      fontSize: "2.8cqw",
                      borderColor: "rgba(255,255,255,0.22)",
                      backgroundColor: "rgba(255,255,255,0.08)",
                      color: theme.accentColor,
                    }}
                  >
                    AP
                  </div>
                )}
                <h1
                  className="font-bold tracking-tight leading-tight"
                  style={{
                    fontSize: "4.6cqw",
                    textShadow: textShadowStyle,
                  }}
                >
                  {display.churchName || "Welcome to Worship"}
                </h1>
                {display.churchSubtitle && (
                  <p
                    className="mt-[1.4cqh] font-sans font-medium opacity-85"
                    style={{
                      fontSize: "2.1cqw",
                      color: theme.secondaryColor,
                      textShadow: textShadowStyle,
                    }}
                  >
                    {display.churchSubtitle}
                  </p>
                )}
                {countdown.active && countdown.showOnProjector && (
                  <div
                    className="mt-[4cqh] px-[3cqw] py-[1.6cqh] rounded-2xl border backdrop-blur-md"
                    style={{
                      borderColor: "rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(2, 6, 23, 0.4)",
                    }}
                  >
                    <div
                      className="uppercase tracking-[0.2em] font-sans opacity-80"
                      style={{ fontSize: "1.3cqw", color: theme.accentColor }}
                    >
                      {countdown.label || "Service Starts In"}
                    </div>
                    <div
                      className="font-mono font-bold tabular-nums leading-none mt-[0.6cqh]"
                      style={{ fontSize: "5.2cqw", color: theme.textColor }}
                    >
                      {formatCountdown(countdown.remainingSeconds)}
                    </div>
                  </div>
                )}
              </div>
            ) : slide ? (
              <div
                className={`w-full max-w-[88cqw] flex flex-col ${
                  display.textAlign === "center" ? "items-center" : "items-start"
                }`}
              >
                {slide.heading && (
                  <div
                    className="font-bold tracking-tight mb-[2.4cqh] leading-tight"
                    style={{
                      fontSize: `${Math.max(2.6, dynamicSize * 0.92)}cqw`,
                      color: theme.accentColor,
                      textShadow: textShadowStyle,
                    }}
                  >
                    {slide.heading}
                  </div>
                )}

                <div
                  className={`w-full ${
                    slide.secondaryText && slide.secondaryLayout === "side-by-side"
                      ? "grid grid-cols-2 gap-[3cqw] items-center text-left"
                      : "flex flex-col"
                  } ${
                    !(slide.secondaryText && slide.secondaryLayout === "side-by-side") &&
                    display.textAlign === "center"
                      ? "items-center text-center"
                      : "items-start text-left"
                  }`}
                >
                  <div
                    className="whitespace-pre-line font-semibold leading-[1.34] tracking-[-0.01em]"
                    style={{
                      fontSize: `${
                        slide.secondaryText && slide.secondaryLayout === "side-by-side"
                          ? Math.max(1.85, dynamicSize * 0.88)
                          : dynamicSize
                      }cqw`,
                      textShadow: textShadowStyle,
                      textWrap: "balance",
                    }}
                  >
                    {slide.text}
                  </div>

                  {slide.secondaryText && (
                    <div
                      className={
                        slide.secondaryLayout === "side-by-side"
                          ? "pl-[3cqw] border-l h-full"
                          : "mt-[2.8cqh] pt-[2.2cqh] border-t w-full"
                      }
                      style={{ borderColor: "rgba(255,255,255,0.2)" }}
                    >
                      {slide.secondaryLabel && (
                        <div
                          className="font-sans uppercase tracking-widest font-semibold mb-[0.7cqh]"
                          style={{
                            fontSize: "1.35cqw",
                            color: theme.accentColor,
                          }}
                        >
                          {slide.secondaryLabel}
                        </div>
                      )}
                      <div
                        className="whitespace-pre-line font-medium leading-[1.35] opacity-90"
                        style={{
                          fontSize: `${Math.max(1.8, dynamicSize * 0.84)}cqw`,
                          color: theme.secondaryColor,
                          textShadow: textShadowStyle,
                          textWrap: "balance",
                        }}
                      >
                        {slide.secondaryText}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        <div className="flex flex-col gap-[1.4cqh] min-h-[3.5cqh]">
          {!isClear && alert.active && alert.message.trim() && (
            <div
              className={`mx-auto px-[2.4cqw] py-[1cqh] rounded-xl border font-sans font-semibold tracking-wide backdrop-blur-md shadow-lg ${
                alert.tone === "urgent"
                  ? "bg-amber-500/90 text-slate-950 border-amber-300"
                  : "bg-neutral-900/85 text-white border-white/20"
              }`}
              style={{ fontSize: "1.85cqw" }}
            >
              {alert.message}
            </div>
          )}

          {!isClear && !effectiveLogoMode && display.showFooter && slide?.footer && (
            <div
              className={`font-sans opacity-65 ${
                display.textAlign === "center" ? "text-center" : "text-left"
              }`}
              style={{
                fontSize: "1.25cqw",
                color: theme.secondaryColor,
                textShadow: textShadowStyle,
              }}
            >
              {slide.footer}
            </div>
          )}
        </div>
      </div>

      <div
        className={`absolute inset-0 z-40 bg-black pointer-events-none transition-opacity duration-300 ${
          isBlackout ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
