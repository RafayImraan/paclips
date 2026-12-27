import type { CSSProperties } from "react";

type MoneyPiece = {
  id: string;
  kind: "note" | "coin";
  left: string;
  delay: string;
  duration: string;
  size: string;
  drift: string;
  denomination?: string;
  asset?: number;
};

const pieces: MoneyPiece[] = [
  { id: "note-1", kind: "note", asset: 1, left: "2%", delay: "-11s", duration: "15s", size: "0.94", drift: "-74px" },
  { id: "coin-1", kind: "coin", left: "8%", delay: "-4s", duration: "13s", size: "0.94", drift: "54px" },
  { id: "note-2", kind: "note", asset: 2, left: "15%", delay: "-8s", duration: "18s", size: "0.76", drift: "88px" },
  { id: "coin-2", kind: "coin", left: "21%", delay: "-9s", duration: "14s", size: "1.05", drift: "-62px" },
  { id: "note-3", kind: "note", asset: 3, left: "28%", delay: "-2s", duration: "16s", size: "0.92", drift: "67px" },
  { id: "coin-3", kind: "coin", left: "35%", delay: "-6s", duration: "12s", size: "0.9", drift: "-91px" },
  { id: "note-4", kind: "note", asset: 4, left: "42%", delay: "-8s", duration: "19s", size: "0.83", drift: "72px" },
  { id: "coin-4", kind: "coin", left: "50%", delay: "-12s", duration: "15s", size: "0.98", drift: "-49px" },
  { id: "note-5", kind: "note", asset: 5, left: "57%", delay: "-5s", duration: "16s", size: "0.94", drift: "-85px" },
  { id: "coin-5", kind: "coin", left: "64%", delay: "-6s", duration: "13s", size: "0.94", drift: "81px" },
  { id: "note-6", kind: "note", asset: 6, left: "71%", delay: "-11s", duration: "18s", size: "0.8", drift: "-66px" },
  { id: "coin-6", kind: "coin", left: "78%", delay: "-3s", duration: "14s", size: "1.08", drift: "57px" },
  { id: "note-7", kind: "note", asset: 1, left: "85%", delay: "-3s", duration: "15s", size: "0.9", drift: "95px" },
  { id: "coin-7", kind: "coin", left: "92%", delay: "-9s", duration: "15s", size: "0.86", drift: "-75px" },
  { id: "note-8", kind: "note", asset: 4, left: "97%", delay: "-10s", duration: "17s", size: "0.87", drift: "-54px" },
];

export function LaunchMoneyRain() {
  return (
    <div className="launch-money-rain" aria-hidden="true">
      {pieces.map((piece) => {
        const style = {
          "--money-left": piece.left,
          "--money-delay": piece.delay,
          "--money-duration": piece.duration,
          "--money-size": piece.size,
          "--money-drift": piece.drift,
          ...(piece.asset ? { "--money-image": `url("/images/launch-notes/note-${piece.asset}.png")` } : {}),
        } as CSSProperties;

        return (
          <span className="launch-money-fall" key={piece.id} style={style}>
            {piece.kind === "note" ? (
              <span className="launch-money-note">
                <span className="launch-money-note-value">{piece.denomination}</span>
                <span className="launch-money-note-seal">₨</span>
                <span className="launch-money-note-word">PAKISTAN</span>
              </span>
            ) : (
              <span className="launch-money-coin"><span>₨</span></span>
            )}
          </span>
        );
      })}
    </div>
  );
}
